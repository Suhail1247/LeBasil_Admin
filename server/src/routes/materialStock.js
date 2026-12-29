
import express from 'express'
import mongoose from 'mongoose'

import Material from '../models/Material.js'
import MaterialCategory from '../models/MaterialCategory.js'
import MaterialStockTransaction from '../models/MaterialStockTransaction.js'
import Entity from '../models/Entity.js'
import StockTransaction from '../models/StockTransaction.js'

const router = express.Router()

const updateInventoryQuantity = async (
  material,
  quantity,
  session,
  userId
) => {
  const materialId = String(material._id)

  let inventory = material.inventoryItem
    ? await Entity.findById(material.inventoryItem).session(session)
    : null

  // Try finding the linked Inventory item using materialId.
  if (!inventory) {
    inventory = await Entity.findOne({
      'data.materialId': materialId,
    }).session(session)
  }

  // If missing, automatically create the Inventory item.
  if (!inventory) {
    const openingQuantity = Number(
      material.currentStock || 0
    )

    const reorderLevel = Number(
      material.reorderLevel || 0
    )

    let status = 'Available'

    if (openingQuantity <= 0) {
      status = 'Out of Stock'
    } else if (openingQuantity <= reorderLevel) {
      status = 'Low Stock'
    }

    inventory = new Entity({
      name: material.name,
      code: material.casNumber || '',
      category: 'Raw Material',
      quantity: openingQuantity,
      unit: material.unit || 'g',
      reorderLevel,
      description: material.description || '',
      notes: material.supplier
        ? `Supplier: ${material.supplier}`
        : '',
      status,

      data: {
        materialId,
        casNumber: material.casNumber || '',
        supplier: material.supplier || '',
        costPerGram: Number(material.costPerGram || 0),
        ifraLimit: Number(material.ifraLimit || 0),
        euLimit: Number(material.euLimit || 0),
        bisLimit: Number(material.bisLimit || 0),
        boilingPoint: material.boilingPoint ?? null,
        isDiluted: Boolean(material.isDiluted),
      },

      createdBy: userId || material.createdBy,
    })

    await inventory.save({ session })

    // Record the existing stock as opening stock.
    if (openingQuantity > 0) {
      await StockTransaction.create(
        [
          {
            inventoryItem: inventory._id,
            type: 'Opening Stock',
            quantity: openingQuantity,
            balanceAfter: openingQuantity,
            note: 'Inventory record created automatically from existing material',
            createdBy: userId || material.createdBy,
          },
        ],
        { session }
      )
    }
  }

  // Update Inventory balance.
  inventory.quantity = quantity

  if (quantity <= 0) {
    inventory.status = 'Out of Stock'
  } else if (
    quantity <= Number(inventory.reorderLevel || 0)
  ) {
    inventory.status = 'Low Stock'
  } else {
    inventory.status = 'Available'
  }

  await inventory.save({ session })

  // Keep Material linked and synchronized.
  material.inventoryItem = inventory._id
  material.currentStock = quantity

  await material.save({ session })

  return inventory
}


const createInventoryTransaction = async (
  inventory,
  type,
  quantity,
  balanceAfter,
  note,
  userId,
  session
) => {
  return StockTransaction.create(
    [
      {
        inventoryItem: inventory._id,
        type,
        quantity,
        balanceAfter,
        note,
        createdBy: userId,
      },
    ],
    { session }
  )
}

// GET /api/materials/:id/stock-history
router.get('/:id/stock-history', async (req, res) => {
  try {
    const transactions = await MaterialStockTransaction
      .find({ material: req.params.id })
      .sort({ createdAt: -1 })
      .limit(500)

    res.json(transactions)
  } catch (e) {
    res.status(500).json({
      message: e.message,
    })
  }
})

// POST /api/materials/:id/add-stock
router.post('/:id/add-stock', async (req, res) => {
  const quantity = Number(req.body.quantity)
  const note = req.body.note || ''
  const session = await mongoose.startSession()

  try {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).json({
        message: 'Quantity must be greater than 0',
      })
    }

    session.startTransaction()

    const material = await Material
      .findById(req.params.id)
      .session(session)

    if (!material) {
      throw new Error('Material not found')
    }

    const newBalance =
      Number(material.currentStock || 0) + quantity

    const inventory = await updateInventoryQuantity(
      material,
      newBalance,
      session,
      req.user?._id
    )

    const [materialTransaction] =
      await MaterialStockTransaction.create(
        [
          {
            material: material._id,
            type: 'Stock In',
            quantity,
            balanceAfter: newBalance,
            note,
            createdBy: req.user?._id,
          },
        ],
        { session }
      )

    await createInventoryTransaction(
      inventory,
      'Stock In',
      quantity,
      newBalance,
      note || 'Manual material stock addition',
      req.user?._id,
      session
    )

    await session.commitTransaction()

    res.status(201).json({
      material,
      transaction: materialTransaction,
    })
  } catch (e) {
    if (session.inTransaction()) {
      await session.abortTransaction()
    }

    res.status(400).json({
      message: e.message,
    })
  } finally {
    session.endSession()
  }
})

/*
 * AUTOMATIC MATERIAL DILUTION
 *
 * Inputs:
 * - materialQuantity
 * - solventId
 * - solventQuantity
 * - date
 * - odorDescription
 *
 * Automatic calculations:
 * concentration = base quantity / total numeric quantity * 100
 * output quantity = base quantity + solvent quantity
 * output unit = solvent unit
 */

router.post('/:id/dilute', async (req, res) => {
  const {
    solventId,
    materialQuantity,
    solventQuantity,
    date,
    odorDescription,
  } = req.body

  const baseQty = Number(materialQuantity)
  const solventQty = Number(solventQuantity)

  if (!Number.isFinite(baseQty) || baseQty <= 0) {
    return res.status(400).json({
      message: 'Enter a valid base material quantity',
    })
  }

  if (!Number.isFinite(solventQty) || solventQty <= 0) {
    return res.status(400).json({
      message: 'Enter a valid solvent quantity',
    })
  }

  if (!mongoose.isValidObjectId(solventId)) {
    return res.status(400).json({
      message: 'Please select a valid solvent',
    })
  }

  const dilutionDate = date ? new Date(date) : new Date()

  if (Number.isNaN(dilutionDate.getTime())) {
    return res.status(400).json({
      message: 'Invalid dilution date',
    })
  }

  const session = await mongoose.startSession()

  try {
    session.startTransaction()

    const baseMaterial = await Material
      .findById(req.params.id)
      .session(session)

    const solventMaterial = await Material
      .findById(solventId)
      .session(session)

    if (!baseMaterial) {
      throw new Error('Base material not found')
    }

    if (!solventMaterial) {
      throw new Error('Selected solvent not found')
    }

    if (
      String(baseMaterial._id) ===
      String(solventMaterial._id)
    ) {
      throw new Error(
        'A material cannot be used as its own solvent'
      )
    }

    // Verify that the base material is not itself a solvent.
    const baseCategory = await MaterialCategory
      .findById(baseMaterial.category)
      .session(session)

    const baseCategoryName = String(
      baseCategory?.name || ''
    ).trim().toLowerCase()

    if (
      ['solvent', 'solvents'].includes(baseCategoryName)
    ) {
      throw new Error(
        'Select a non-solvent material as the base material'
      )
    }

    // Verify that the selected solvent belongs to Solvent category.
    const solventCategory = await MaterialCategory
      .findById(solventMaterial.category)
      .session(session)

    const solventCategoryName = String(
      solventCategory?.name || ''
    ).trim().toLowerCase()

    if (
      !['solvent', 'solvents'].includes(solventCategoryName)
    ) {
      throw new Error(
        'Please select a material from the Solvent category'
      )
    }

    // Validate available source stocks.
    const baseAvailable = Number(
      baseMaterial.currentStock || 0
    )

    const solventAvailable = Number(
      solventMaterial.currentStock || 0
    )

    if (baseQty > baseAvailable) {
      throw new Error(
        `Insufficient ${baseMaterial.name} stock. Available: ${baseAvailable} ${baseMaterial.unit}`
      )
    }

    if (solventQty > solventAvailable) {
      throw new Error(
        `Insufficient ${solventMaterial.name} stock. Available: ${solventAvailable} ${solventMaterial.unit}`
      )
    }

    // AUTOMATIC CALCULATIONS
    const totalNumericQuantity = baseQty + solventQty

    const concentration = Number(
      ((baseQty / totalNumericQuantity) * 100).toFixed(2)
    )

    const concentrationLabel = String(concentration)

    const outputQuantity = totalNumericQuantity

    // The new diluted stock uses the selected solvent's unit.
    const outputUnit = solventMaterial.unit

    const dilutedName =
      `${baseMaterial.name}@${concentrationLabel}%`

    const baseBalance =
      baseAvailable - baseQty

    const solventBalance =
      solventAvailable - solventQty

    // Deduct base material and synchronize Inventory.
    const baseInventory = await updateInventoryQuantity(
      baseMaterial,
      baseBalance,
      session,
      req.user?._id
    )

    // Deduct solvent and synchronize Inventory.
    const solventInventory = await updateInventoryQuantity(
      solventMaterial,
      solventBalance,
      session,
      req.user?._id
    )

    const note =
      `Used for dilution batch: ${dilutedName}`

    // Material history: base deduction.
    await MaterialStockTransaction.create(
      [
        {
          material: baseMaterial._id,
          type: 'Dilution Deduction',
          quantity: baseQty,
          balanceAfter: baseBalance,
          note,
          createdBy: req.user?._id,
        },
      ],
      { session }
    )

    // Material history: solvent deduction.
    await MaterialStockTransaction.create(
      [
        {
          material: solventMaterial._id,
          type: 'Dilution Deduction',
          quantity: solventQty,
          balanceAfter: solventBalance,
          note,
          createdBy: req.user?._id,
        },
      ],
      { session }
    )

    // Inventory history: base deduction.
    await createInventoryTransaction(
      baseInventory,
      'Dilution Deduction',
      baseQty,
      baseBalance,
      note,
      req.user?._id,
      session
    )

    // Inventory history: solvent deduction.
    await createInventoryTransaction(
      solventInventory,
      'Dilution Deduction',
      solventQty,
      solventBalance,
      note,
      req.user?._id,
      session
    )

    // Create the new diluted Material automatically.
    const [dilutedMaterial] = await Material.create(
      [
        {
          name: dilutedName,
          casNumber: baseMaterial.casNumber,
          category: baseMaterial.category,
          supplier: baseMaterial.supplier,

          unit: outputUnit,
          currentStock: outputQuantity,
          reorderLevel: 0,

          costPerGram: baseMaterial.costPerGram,
          ifraLimit: baseMaterial.ifraLimit,
          euLimit: baseMaterial.euLimit,
          bisLimit: baseMaterial.bisLimit,
          boilingPoint: baseMaterial.boilingPoint,

          fragranceNote: baseMaterial.fragranceNote,
          description:
            `Diluted from ${baseMaterial.name} using ${solventMaterial.name}.`,

          odorImpact: baseMaterial.odorImpact,
          odorSubstantivity: baseMaterial.odorSubstantivity,
          recommendedDilution: baseMaterial.recommendedDilution,
          solubleIn: baseMaterial.solubleIn,
          molecularWeight: baseMaterial.molecularWeight,

          isDiluted: true,
          dilutedFrom: baseMaterial._id,
          dilutionSolvent: solventMaterial._id,
          dilutionConcentration: concentration,
          dilutionDate,
          date: dilutionDate,
          odorDescription: odorDescription || '',

          dilutionDetails: {
            baseQuantity: baseQty,
            baseUnit: baseMaterial.unit,
            solventQuantity: solventQty,
            solventUnit: solventMaterial.unit,
            finalQuantity: outputQuantity,
            finalUnit: outputUnit,
            odorDescription: odorDescription || '',
          },

          createdBy: req.user?._id,
        },
      ],
      { session }
    )

    // Create linked Inventory item for diluted Material.
    const [dilutedInventory] = await Entity.create(
      [
        {
          name: dilutedName,
          code: `DIL-${String(dilutedMaterial._id)
            .slice(-8)
            .toUpperCase()}`,
          category: 'Raw Material',
          status: 'Available',
          description:
            `Diluted from ${baseMaterial.name} using ${solventMaterial.name}.`,
          quantity: outputQuantity,
          unit: outputUnit,
          reorderLevel: 0,

          data: {
            materialId: String(dilutedMaterial._id),
            isDiluted: true,
            dilutedFrom: String(baseMaterial._id),
            dilutionSolvent: String(solventMaterial._id),
            dilutionConcentration: concentration,
          },

          createdBy: req.user?._id,
        },
      ],
      { session }
    )

    dilutedMaterial.inventoryItem = dilutedInventory._id
    await dilutedMaterial.save({ session })

    // New diluted stock in Material history.
    await MaterialStockTransaction.create(
      [
        {
          material: dilutedMaterial._id,
          type: 'Dilution Output',
          quantity: outputQuantity,
          balanceAfter: outputQuantity,
          note,
          createdBy: req.user?._id,
        },
      ],
      { session }
    )

    // New diluted stock in Inventory history.
    await createInventoryTransaction(
      dilutedInventory,
      'Dilution Output',
      outputQuantity,
      outputQuantity,
      note,
      req.user?._id,
      session
    )

    await session.commitTransaction()

    res.status(201).json({
      message: 'Dilution completed successfully',

      calculation: {
        concentration,
        materialName: dilutedName,
        outputQuantity,
        outputUnit,
      },

      baseMaterial,
      solventMaterial,
      dilutedMaterial,
    })
  } catch (e) {
    if (session.inTransaction()) {
      await session.abortTransaction()
    }

    res.status(400).json({
      message: e.message,
    })
  } finally {
    session.endSession()
  }
})

export default router
