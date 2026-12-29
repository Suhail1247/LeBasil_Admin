import { Router } from 'express'
import mongoose from 'mongoose'

import { protect } from '../middleware/auth.js'
import Accord from '../models/Accord.js'
import Material from '../models/Material.js'
import MaterialStockTransaction from '../models/MaterialStockTransaction.js'
import StockTransaction from '../models/StockTransaction.js'
import Entity from '../models/Entity.js'

const router = Router()
router.use(protect)

// Accord calculation convention:
// g and ml are both counted as 1 formula gram per entered unit.
// kg and L are counted as 1000 formula grams per entered unit.
// This is a user-defined formulation convention, not a physical density conversion.
// Material stock is always deducted/returned in its original unit.
const unitInfo = {
  g: { dimension: 'formula', factor: 1, baseUnit: 'g' },
  kg: { dimension: 'formula', factor: 1000, baseUnit: 'g' },
  ml: { dimension: 'formula', factor: 1, baseUnit: 'g' },
  L: { dimension: 'formula', factor: 1000, baseUnit: 'g' },
  pcs: { dimension: 'count', factor: 1, baseUnit: 'pcs' },
}

const outputUnits = ['g', 'ml', 'pcs']
const percentageTolerance = 0.15

const getStockStatus = (quantity, reorderLevel = 0) => {
  if (quantity <= 0) return 'Out of Stock'
  if (quantity <= reorderLevel) return 'Low Stock'
  return 'Available'
}

const isDiluentCategory = (category) => {
  const categoryName =
    typeof category === 'string' ? category : category?.name || ''
  return /solvent|diluent/i.test(categoryName)
}

const isCloseTo100 = (value) =>
  Number.isFinite(value) && Math.abs(value - 100) <= percentageTolerance

const formatAccord = (row) => {
  if (!row) return row
  const item = row.toObject ? row.toObject() : row

  return {
    ...item,
    currentStock: Number(
      item.inventoryItem?.quantity ?? item.currentStock ?? 0
    ),
    unit: item.inventoryItem?.unit || item.unit,
  }
}

// GET ALL ACCORDS
router.get('/', async (req, res) => {
  try {
    const rows = await Accord.find()
      .populate('ingredients.material', 'name unit category')
      .populate('inventoryItem')
      .sort({ createdAt: -1 })
      .limit(500)

    res.json(rows.map(formatAccord))
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// GET ONE ACCORD
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Accord ID' })
    }

    const row = await Accord.findById(req.params.id)
      .populate('ingredients.material', 'name unit category')
      .populate('inventoryItem')

    if (!row) {
      return res.status(404).json({ message: 'Accord not found' })
    }

    res.json(formatAccord(row))
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Material stock helpers used when an Accord formula is edited or deleted.
const findMaterialInventory = async (material, session) => {
  let inventory = material.inventoryItem
    ? await Entity.findById(material.inventoryItem).session(session)
    : null

  if (!inventory) {
    inventory = await Entity.findOne({
      'data.materialId': String(material._id),
    }).session(session)
  }

  if (!inventory) {
    throw new Error(
      `Inventory link is missing for material ${material.name}. Repair its inventory link before editing or deleting this Accord.`
    )
  }

  return inventory
}

const applyMaterialStockChange = async ({
  material,
  inventory,
  delta,
  transactionType,
  note,
  session,
  userId,
}) => {
  const nextQuantity = Number(inventory.quantity || 0) + delta

  if (nextQuantity < -0.000001) {
    throw new Error(`Insufficient stock for ${material.name}`)
  }

  const balance = Math.max(0, nextQuantity)
  inventory.quantity = balance
  inventory.status = getStockStatus(
    balance,
    Number(inventory.reorderLevel || 0)
  )
  await inventory.save({ session })

  material.inventoryItem = inventory._id
  material.currentStock = balance
  await material.save({ session })

  const transactionQuantity = Math.abs(delta)
  await MaterialStockTransaction.create(
    [
      {
        material: material._id,
        type: transactionType,
        quantity: transactionQuantity,
        balanceAfter: balance,
        note,
        createdBy: userId,
      },
    ],
    { session }
  )

  await StockTransaction.create(
    [
      {
        inventoryItem: inventory._id,
        type: transactionType,
        quantity: transactionQuantity,
        balanceAfter: balance,
        note,
        createdBy: userId,
      },
    ],
    { session }
  )
}

const prepareUpdatedAccordRecipe = async ({
  ingredients,
  outputQuantity,
  outputUnit,
  session,
  userId,
  accordName,
}) => {
  if (!Array.isArray(ingredients) || ingredients.length < 2) {
    throw new Error('An Accord needs at least two ingredients')
  }

  const ids = ingredients.map((item) => String(item.materialId || ''))
  if (ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    throw new Error('One or more ingredient IDs are invalid')
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error('The same material cannot be added more than once')
  }

  const prepared = []
  const dimensions = new Set()

  for (const input of ingredients) {
    const quantity = Number(input.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Every ingredient quantity must be greater than zero')
    }

    const material = await Material.findById(input.materialId)
      .populate('category', 'name')
      .session(session)

    if (!material) throw new Error('An ingredient material was not found')

    const unit = material.unit || 'g'
    const conversion = unitInfo[unit]
    if (!conversion) throw new Error(`Unsupported unit for ${material.name}: ${unit}`)

    const inventory = await findMaterialInventory(material, session)
    if (inventory.unit && inventory.unit !== unit) {
      throw new Error(`Unit mismatch between ${material.name} and its inventory record`)
    }

    const available = Number(inventory.quantity || 0)
    if (quantity > available) {
      throw new Error(
        `Insufficient stock for ${material.name}. Available: ${available} ${unit}`
      )
    }

    const isDiluent = typeof input.isDiluent === 'boolean'
      ? input.isDiluent
      : isDiluentCategory(material.category)

    dimensions.add(conversion.dimension)
    prepared.push({
      material,
      inventory,
      quantity,
      unit,
      conversion,
      quantityInBaseUnit: quantity * conversion.factor,
      newBalance: available - quantity,
      isDiluent,
      inputRelativePercent: Number(input.relativePercent),
      inputAbsolutePercent: Number(input.absolutePercent),
    })
  }

  const isMixedUnit = dimensions.size > 1
  const totalQuantityInBaseUnit = prepared.reduce(
    (sum, item) => sum + item.quantityInBaseUnit,
    0
  )
  const nonDiluentQuantityInBaseUnit = prepared
    .filter((item) => !item.isDiluent)
    .reduce((sum, item) => sum + item.quantityInBaseUnit, 0)

  if (nonDiluentQuantityInBaseUnit <= 0) {
    throw new Error('Mark at least one ingredient as a non-solvent/base material')
  }

  let accordUnit
  let accordStock
  let percentageMode = 'automatic'

  if (!isMixedUnit) {
    accordUnit = prepared[0].conversion.baseUnit
    accordStock = totalQuantityInBaseUnit

    for (const item of prepared) {
      item.relativePercent =
        (item.quantityInBaseUnit / nonDiluentQuantityInBaseUnit) * 100
      item.absolutePercent =
        (item.quantityInBaseUnit / totalQuantityInBaseUnit) * 100
    }
  } else {
    percentageMode = 'manual'
    const amount = Number(outputQuantity)
    const unit = String(outputUnit || '')

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Enter the measured final Accord output quantity')
    }
    if (!outputUnits.includes(unit)) {
      throw new Error('Choose a valid final Accord output unit: g, ml or pcs')
    }
    if (prepared.some((item) =>
      !Number.isFinite(item.inputRelativePercent) ||
      item.inputRelativePercent < 0 ||
      !Number.isFinite(item.inputAbsolutePercent) ||
      item.inputAbsolutePercent < 0 ||
      item.inputAbsolutePercent > 100
    )) {
      throw new Error('Enter valid Relative % and Absolute % for every ingredient')
    }

    const relativeTotal = prepared
      .filter((item) => !item.isDiluent)
      .reduce((sum, item) => sum + item.inputRelativePercent, 0)
    const absoluteTotal = prepared.reduce(
      (sum, item) => sum + item.inputAbsolutePercent,
      0
    )

    if (!isCloseTo100(relativeTotal)) {
      throw new Error(
        `Relative % for non-solvent/base materials must total 100%. Current total: ${relativeTotal.toFixed(2)}%.`
      )
    }
    if (!isCloseTo100(absoluteTotal)) {
      throw new Error(
        `Absolute % for all ingredients must total 100%. Current total: ${absoluteTotal.toFixed(2)}%.`
      )
    }

    for (const item of prepared) {
      item.relativePercent = item.inputRelativePercent
      item.absolutePercent = item.inputAbsolutePercent
    }

    accordUnit = unit
    accordStock = amount
  }

  const snapshots = []
  for (const item of prepared) {
    const {
      material,
      inventory,
      quantity,
      unit,
      quantityInBaseUnit,
      newBalance,
      isDiluent,
      relativePercent,
      absolutePercent,
    } = item

    await applyMaterialStockChange({
      material,
      inventory,
      delta: -quantity,
      transactionType: 'Production Deduction',
      note: `Used to update Accord: ${accordName}`,
      session,
      userId,
    })

    snapshots.push({
      material: material._id,
      materialName: material.name,
      quantity,
      unit,
      quantityInBaseUnit,
      isDiluent,
      relativePercent: Number(relativePercent.toFixed(4)),
      absolutePercent: Number(absolutePercent.toFixed(4)),
    })
  }

  return {
    snapshots,
    accordStock,
    accordUnit,
    percentageMode,
    isMixedUnit,
  }
}

// UPDATE ACCORD. Formula changes are permitted only while the full created
// Accord batch is still in stock, so ingredient deductions can be reversed safely.
router.put('/:id', async (req, res) => {
  const session = await mongoose.startSession()

  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Accord ID' })
    }

    await session.withTransaction(async () => {
      const accord = await Accord.findById(req.params.id).session(session)
      if (!accord) throw new Error('Accord not found')

      const name = String(req.body.name ?? accord.name).trim()
      if (!name) throw new Error('Accord name is required')

      const inventory = accord.inventoryItem
        ? await Entity.findById(accord.inventoryItem).session(session)
        : null
      if (!inventory) throw new Error('Linked Accord inventory item was not found')

      // A name-only edit does not affect the recipe or stock. The detail
      // editor sends the formula as well, so detect an unchanged formula here.
      let sameFormula = false
      if (Array.isArray(req.body.ingredients)) {
        const oldIngredients = accord.ingredients || []
        const incomingIngredients = req.body.ingredients
        const oldByMaterial = new Map(
          oldIngredients.map((item) => [
            String(item.material?._id || item.material),
            item,
          ])
        )

        sameFormula = incomingIngredients.length === oldIngredients.length &&
          incomingIngredients.every((item) => {
            const old = oldByMaterial.get(String(item.materialId || ''))
            if (!old) return false
            const sameQuantity = Math.abs(Number(old.quantity) - Number(item.quantity)) <= 0.000001
            const sameDiluent = Boolean(old.isDiluent) === Boolean(item.isDiluent)
            if (!sameQuantity || !sameDiluent) return false

            if (accord.percentageMode === 'manual') {
              const sameRelative = Math.abs(Number(old.relativePercent) - Number(item.relativePercent)) <= 0.0001
              const sameAbsolute = Math.abs(Number(old.absolutePercent) - Number(item.absolutePercent)) <= 0.0001
              return sameRelative && sameAbsolute
            }
            return true
          })

        if (sameFormula && accord.percentageMode === 'manual') {
          // Legacy manual-percentage formulas may have been created before
          // g/ml were unified as formula-gram equivalents. Compare their
          // percentages, and compare output fields only when the client sends them.
          const sameRelative = incomingIngredients.every((item) => {
            const old = oldByMaterial.get(String(item.materialId || ''))
            return Math.abs(Number(old.relativePercent) - Number(item.relativePercent)) <= 0.0001
          })
          const sameAbsolute = incomingIngredients.every((item) => {
            const old = oldByMaterial.get(String(item.materialId || ''))
            return Math.abs(Number(old.absolutePercent) - Number(item.absolutePercent)) <= 0.0001
          })
          sameFormula = sameFormula && sameRelative && sameAbsolute
          if (sameFormula && (req.body.outputQuantity != null || req.body.outputUnit != null)) {
            sameFormula =
              (req.body.outputQuantity == null || Math.abs(Number(inventory.quantity || 0) - Number(req.body.outputQuantity)) <= 0.000001) &&
              (req.body.outputUnit == null || String(inventory.unit) === String(req.body.outputUnit))
          }
        }
      }

      if (!Array.isArray(req.body.ingredients) || sameFormula) {
        accord.name = name
        inventory.name = name
        await accord.save({ session })
        await inventory.save({ session })
        return
      }

      const inventoryQuantity = Number(inventory.quantity || 0)
      const originalOutput = Number(accord.currentStock || 0)
      if (
        inventory.unit !== accord.unit ||
        Math.abs(inventoryQuantity - originalOutput) > 0.000001
      ) {
        throw new Error(
          'This Accord has already been used or its stock has changed. Its formula cannot be edited safely.'
        )
      }

      // Reverse the original ingredient deductions first.
      for (const ingredient of accord.ingredients || []) {
        const materialId = ingredient.material?._id || ingredient.material
        const material = await Material.findById(materialId).session(session)
        if (!material) {
          throw new Error(
            `Original ingredient ${ingredient.materialName || ''} no longer exists. The Accord cannot be edited safely.`
          )
        }

        const inventoryRow = await findMaterialInventory(material, session)
        const originalUnit = ingredient.unit || material.unit
        if (material.unit !== originalUnit || inventoryRow.unit !== originalUnit) {
          throw new Error(
            `The unit for ${material.name} has changed since this Accord was created. Restore its original unit before editing.`
          )
        }

        await applyMaterialStockChange({
          material,
          inventory: inventoryRow,
          delta: Number(ingredient.quantity || 0),
          transactionType: 'Adjustment',
          note: `Returned to stock while editing Accord: ${accord.name}`,
          session,
          userId: req.user?._id,
        })
      }

      const recipe = await prepareUpdatedAccordRecipe({
        ingredients: req.body.ingredients,
        outputQuantity: req.body.outputQuantity,
        outputUnit: req.body.outputUnit,
        session,
        userId: req.user?._id,
        accordName: name,
      })

      const previousStock = Number(inventory.quantity || 0)
      const previousUnit = inventory.unit

      accord.name = name
      accord.ingredients = recipe.snapshots
      accord.currentStock = recipe.accordStock
      accord.unit = recipe.accordUnit
      accord.percentageMode = recipe.percentageMode
      accord.isMixedUnit = recipe.isMixedUnit
      await accord.save({ session })

      inventory.name = name
      inventory.quantity = recipe.accordStock
      inventory.unit = recipe.accordUnit
      inventory.status = getStockStatus(
        recipe.accordStock,
        Number(inventory.reorderLevel || 0)
      )
      await inventory.save({ session })

      await StockTransaction.create(
        [
          {
            inventoryItem: inventory._id,
            type: 'Adjustment',
            quantity: Math.abs(recipe.accordStock - previousStock),
            balanceAfter: recipe.accordStock,
            note: `Accord formula edited (${previousStock} ${previousUnit} → ${recipe.accordStock} ${recipe.accordUnit})`,
            createdBy: req.user?._id,
          },
        ],
        { session }
      )
    })

    const updated = await Accord.findById(req.params.id)
      .populate('ingredients.material', 'name unit category')
      .populate('inventoryItem')

    res.json(formatAccord(updated))
  } catch (error) {
    res.status(400).json({ message: error.message })
  } finally {
    await session.endSession()
  }
})

// DELETE ACCORD. Return its ingredients only when none of the Accord stock
// has been consumed or adjusted, then remove its linked Inventory record.
router.delete('/:id', async (req, res) => {
  const session = await mongoose.startSession()

  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Accord ID' })
    }

    await session.withTransaction(async () => {
      const accord = await Accord.findById(req.params.id).session(session)
      if (!accord) throw new Error('Accord not found')

      const inventory = accord.inventoryItem
        ? await Entity.findById(accord.inventoryItem).session(session)
        : null
      if (!inventory) throw new Error('Linked Accord inventory item was not found')

      const currentQuantity = Number(inventory.quantity || 0)
      const originalOutput = Number(accord.currentStock || 0)
      if (
        inventory.unit !== accord.unit ||
        Math.abs(currentQuantity - originalOutput) > 0.000001
      ) {
        throw new Error(
          'This Accord has already been used or its stock has changed. It cannot be deleted safely.'
        )
      }

      // Return every original ingredient to its source Material and Inventory.
      for (const ingredient of accord.ingredients || []) {
        const materialId = ingredient.material?._id || ingredient.material
        const material = await Material.findById(materialId).session(session)
        if (!material) {
          throw new Error(
            `Original ingredient ${ingredient.materialName || ''} no longer exists. The Accord cannot be deleted safely.`
          )
        }

        const inventoryRow = await findMaterialInventory(material, session)
        const originalUnit = ingredient.unit || material.unit
        if (material.unit !== originalUnit || inventoryRow.unit !== originalUnit) {
          throw new Error(
            `The unit for ${material.name} has changed since this Accord was created. Restore its original unit before deleting this Accord.`
          )
        }

        await applyMaterialStockChange({
          material,
          inventory: inventoryRow,
          delta: Number(ingredient.quantity || 0),
          transactionType: 'Adjustment',
          note: `Returned to stock because Accord was deleted: ${accord.name}`,
          session,
          userId: req.user?._id,
        })
      }

      await StockTransaction.deleteMany({
        inventoryItem: inventory._id,
      }).session(session)
      await Entity.deleteOne({ _id: inventory._id }).session(session)
      await Accord.deleteOne({ _id: accord._id }).session(session)
    })

    res.json({ message: 'Accord deleted and ingredient stock returned' })
  } catch (error) {
    res.status(400).json({ message: error.message })
  } finally {
    await session.endSession()
  }
})


// CREATE ACCORD, DEDUCT MATERIAL STOCK AND CREATE ACCORD INVENTORY STOCK
router.post('/', async (req, res) => {
  const session = await mongoose.startSession()

  try {
    const name = String(req.body.name || '').trim()
    const ingredients = req.body.ingredients

    if (!name) {
      return res.status(400).json({ message: 'Accord name is required' })
    }

    if (!Array.isArray(ingredients) || ingredients.length < 2) {
      return res.status(400).json({
        message: 'An Accord needs at least two ingredients',
      })
    }

    const ingredientIds = ingredients.map((item) =>
      String(item.materialId || '')
    )

    if (ingredientIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        message: 'One or more ingredient IDs are invalid',
      })
    }

    if (new Set(ingredientIds).size !== ingredientIds.length) {
      return res.status(400).json({
        message: 'The same material cannot be added more than once',
      })
    }

    let createdAccordId = null

    await session.withTransaction(async () => {
      const preparedIngredients = []
      const dimensions = new Set()

      // Validate selected materials and quantities before any stock deduction.
      for (const input of ingredients) {
        const quantity = Number(input.quantity)

        if (!Number.isFinite(quantity) || quantity <= 0) {
          throw new Error(
            'Every ingredient quantity must be greater than zero'
          )
        }

        const material = await Material.findById(input.materialId)
          .populate('category', 'name')
          .session(session)

        if (!material) {
          throw new Error('An ingredient material was not found')
        }

        const unit = material.unit || 'g'
        const conversion = unitInfo[unit]

        if (!conversion) {
          throw new Error(`Unsupported material unit: ${unit}`)
        }

        dimensions.add(conversion.dimension)

        const isDiluent =
          typeof input.isDiluent === 'boolean'
            ? input.isDiluent
            : isDiluentCategory(material.category)

        let inventory = material.inventoryItem
          ? await Entity.findById(material.inventoryItem).session(session)
          : null

        if (!inventory) {
          inventory = await Entity.findOne({
            'data.materialId': String(material._id),
          }).session(session)
        }

        if (!inventory) {
          const openingStock = Number(material.currentStock || 0)
          const [newInventory] = await Entity.create(
            [
              {
                name: material.name,
                code: material.casNumber || '',
                category: 'Raw Material',
                quantity: openingStock,
                unit,
                reorderLevel: Number(material.reorderLevel || 0),
                status: getStockStatus(
                  openingStock,
                  Number(material.reorderLevel || 0)
                ),
                description: material.description || '',
                data: { materialId: String(material._id) },
                createdBy: req.user?._id,
              },
            ],
            { session }
          )

          inventory = newInventory
          material.inventoryItem = inventory._id

          if (openingStock > 0) {
            await StockTransaction.create(
              [
                {
                  inventoryItem: inventory._id,
                  type: 'Opening Stock',
                  quantity: openingStock,
                  balanceAfter: openingStock,
                  note: 'Opening stock synced while creating an Accord',
                  createdBy: req.user?._id,
                },
              ],
              { session }
            )
          }
        }

        if (inventory.unit && inventory.unit !== unit) {
          throw new Error(
            `Unit mismatch between ${material.name} and its inventory record`
          )
        }

        const availableStock = Number(inventory.quantity || 0)
        if (quantity > availableStock) {
          throw new Error(
            `Insufficient stock for ${material.name}. Available: ${availableStock} ${unit}`
          )
        }

        preparedIngredients.push({
          material,
          inventory,
          quantity,
          unit,
          conversion,
          quantityInBaseUnit: quantity * conversion.factor,
          newBalance: availableStock - quantity,
          isDiluent,
          inputRelativePercent: Number(input.relativePercent),
          inputAbsolutePercent: Number(input.absolutePercent),
        })
      }

      // g/kg/ml/L share the same formula-gram basis. Only pcs mixed with
      // formula units requires a separately measured output and manual percentages.
      const isMixedUnit = dimensions.size > 1
      let totalQuantityInBaseUnit = 0
      let nonDiluentQuantityInBaseUnit = 0
      let accordUnit = ''
      let accordStock = 0
      let percentageMode = 'automatic'

      for (const item of preparedIngredients) {
        totalQuantityInBaseUnit += item.quantityInBaseUnit
        if (!item.isDiluent) {
          nonDiluentQuantityInBaseUnit += item.quantityInBaseUnit
        }
      }

      if (nonDiluentQuantityInBaseUnit <= 0) {
        throw new Error(
          'Mark at least one ingredient as a non-solvent/base material to calculate Relative %.'
        )
      }

      if (!isMixedUnit) {
        const firstConversion = preparedIngredients[0].conversion
        accordUnit = firstConversion.baseUnit
        accordStock = totalQuantityInBaseUnit

        for (const item of preparedIngredients) {
          item.relativePercent =
            (item.quantityInBaseUnit / nonDiluentQuantityInBaseUnit) * 100
          item.absolutePercent =
            (item.quantityInBaseUnit / totalQuantityInBaseUnit) * 100
        }
      } else {
        percentageMode = 'manual'
        const outputQuantity = Number(req.body.outputQuantity)
        const outputUnit = String(req.body.outputUnit || '')

        if (!Number.isFinite(outputQuantity) || outputQuantity <= 0) {
          throw new Error(
            'For mixed measurement units, enter the measured final Accord output quantity.'
          )
        }

        if (!outputUnits.includes(outputUnit)) {
          throw new Error(
            'Choose a valid final Accord output unit: g, ml or pcs.'
          )
        }

        if (
          preparedIngredients.some(
            (item) =>
              !Number.isFinite(item.inputRelativePercent) ||
              item.inputRelativePercent < 0 ||
              !Number.isFinite(item.inputAbsolutePercent) ||
              item.inputAbsolutePercent < 0 ||
              item.inputAbsolutePercent > 100
          )
        ) {
          throw new Error(
            'Enter valid Relative % and Absolute % for every ingredient in a mixed-unit Accord.'
          )
        }

        const relativeBaseTotal = preparedIngredients
          .filter((item) => !item.isDiluent)
          .reduce((sum, item) => sum + item.inputRelativePercent, 0)
        const absoluteTotal = preparedIngredients.reduce(
          (sum, item) => sum + item.inputAbsolutePercent,
          0
        )

        if (!isCloseTo100(relativeBaseTotal)) {
          throw new Error(
            `Relative % for non-solvent/base materials must total 100%. Current total: ${relativeBaseTotal.toFixed(2)}%.`
          )
        }

        if (!isCloseTo100(absoluteTotal)) {
          throw new Error(
            `Absolute % for all ingredients must total 100%. Current total: ${absoluteTotal.toFixed(2)}%.`
          )
        }

        for (const item of preparedIngredients) {
          item.relativePercent = item.inputRelativePercent
          item.absolutePercent = item.inputAbsolutePercent
        }

        accordUnit = outputUnit
        accordStock = outputQuantity
      }

      // Deduct each ingredient in its own original unit.
      const accordIngredientSnapshots = []

      for (const item of preparedIngredients) {
        const {
          material,
          inventory,
          quantity,
          unit,
          quantityInBaseUnit,
          newBalance,
          isDiluent,
          relativePercent,
          absolutePercent,
        } = item

        inventory.quantity = newBalance
        inventory.status = getStockStatus(
          newBalance,
          Number(inventory.reorderLevel || 0)
        )
        await inventory.save({ session })

        material.inventoryItem = inventory._id
        material.currentStock = newBalance
        await material.save({ session })

        await MaterialStockTransaction.create(
          [
            {
              material: material._id,
              type: 'Production Deduction',
              quantity,
              balanceAfter: newBalance,
              note: `Used to create Accord: ${name}`,
              createdBy: req.user?._id,
            },
          ],
          { session }
        )

        await StockTransaction.create(
          [
            {
              inventoryItem: inventory._id,
              type: 'Production Deduction',
              quantity,
              balanceAfter: newBalance,
              note: `Used to create Accord: ${name}`,
              createdBy: req.user?._id,
            },
          ],
          { session }
        )

        accordIngredientSnapshots.push({
          material: material._id,
          materialName: material.name,
          quantity,
          unit,
          quantityInBaseUnit,
          isDiluent,
          relativePercent: Number(relativePercent.toFixed(4)),
          absolutePercent: Number(absolutePercent.toFixed(4)),
        })
      }

      const accord = new Accord({
        name,
        ingredients: accordIngredientSnapshots,
        currentStock: accordStock,
        unit: accordUnit,
        percentageMode,
        isMixedUnit,
        createdBy: req.user?._id,
      })

      await accord.save({ session })

      const [accordInventory] = await Entity.create(
        [
          {
            name,
            code: `ACC-${String(accord._id).slice(-6).toUpperCase()}`,
            category: 'Raw Material',
            quantity: accordStock,
            unit: accordUnit,
            reorderLevel: 0,
            status: getStockStatus(accordStock),
            description: 'Created from an Accord recipe',
            notes: 'Accord inventory stock',
            data: {
              itemType: 'Accord',
              accordId: String(accord._id),
            },
            createdBy: req.user?._id,
          },
        ],
        { session }
      )

      accord.inventoryItem = accordInventory._id
      await accord.save({ session })

      await StockTransaction.create(
        [
          {
            inventoryItem: accordInventory._id,
            type: 'Opening Stock',
            quantity: accordStock,
            balanceAfter: accordStock,
            note: 'Initial stock created from Accord recipe',
            createdBy: req.user?._id,
          },
        ],
        { session }
      )

      createdAccordId = accord._id
    })

    const created = await Accord.findById(createdAccordId)
      .populate('ingredients.material', 'name unit category')
      .populate('inventoryItem')

    res.status(201).json(formatAccord(created))
  } catch (error) {
    res.status(400).json({ message: error.message })
  } finally {
    await session.endSession()
  }
})

export default router