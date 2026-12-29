
import { Router } from 'express'
import mongoose from 'mongoose'

import { protect } from '../middleware/auth.js'
import Formula from '../models/Formula.js'
import Material from '../models/Material.js'
import Accord from '../models/Accord.js'
import Batch from '../models/Batch.js'
import MaterialStockTransaction from '../models/MaterialStockTransaction.js'
import StockTransaction from '../models/StockTransaction.js'
import Entity from '../models/Entity.js'

const router = Router()
router.use(protect)

// Formulation convention: 1 ml is treated as 1 g-equivalent.
const unitFactor = {
  g: 1,
  ml: 1,
  kg: 1000,
  L: 1000,
  pcs: 1,
}

const round4 = (value) => Number(value.toFixed(4))
const getId = (value) => String(value?._id || value || '')

const getCurrentVersion = (formula) => {
  if (!formula?.versions?.length) return null

  return (
    formula.versions.find(
      (item) => item.version === formula.currentVersion
    ) || formula.versions[formula.versions.length - 1]
  )
}

const populateFormula = (query) =>
  query
    .populate(
      'versions.ingredients.materialId',
      'name unit category currentStock inventoryItem'
    )
    .populate(
      'versions.ingredients.accordId',
      'name unit currentStock inventoryItem'
    )

const isSolventOrDiluent = (category) => {
  const name =
    typeof category === 'string'
      ? category
      : category?.name || ''

  return /solvent|diluent/i.test(name)
}

// ----------------------------------------------------
// GET SOURCE SNAPSHOT
// ----------------------------------------------------

const getSourceSnapshot = async (input, session = null) => {
  const sourceType =
    input.sourceType === 'Accord' || input.accordId
      ? 'Accord'
      : 'Material'

  const sourceId =
    sourceType === 'Accord'
      ? getId(input.accordId || input.sourceId)
      : getId(input.materialId || input.sourceId)

  if (!mongoose.Types.ObjectId.isValid(sourceId)) {
    throw new Error(`Select a valid ${sourceType.toLowerCase()}`)
  }

  const quantity = Number(input.quantity)

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error(
      'Every ingredient quantity must be greater than zero'
    )
  }

  // MATERIAL
  if (sourceType === 'Material') {
    const materialQuery = Material.findById(sourceId)
      .populate('category', 'name')
      .populate('inventoryItem')

    if (session) materialQuery.session(session)

    const material = await materialQuery

    if (!material) {
      throw new Error('A selected Material was not found')
    }

    const unit = material.unit || 'g'
    const factor = unitFactor[unit]

    if (!factor) {
      throw new Error(
        `Unsupported unit for ${material.name}: ${unit}`
      )
    }

    const available = Number(
      material.inventoryItem?.quantity ??
      material.currentStock ??
      0
    )

    if (quantity > available) {
      throw new Error(
        `Insufficient stock for ${material.name}. Available: ${available} ${unit}`
      )
    }

    const automaticDiluent = isSolventOrDiluent(
      material.category
    )

    const isDiluent =
      typeof input.isDiluent === 'boolean'
        ? input.isDiluent
        : automaticDiluent

    return {
      sourceType,
      materialId: material._id,
      accordId: undefined,
      materialName: material.name,
      quantity,
      unit,
      quantityInBaseUnit: quantity * factor,
      isDiluent,
    }
  }

  // ACCORD
  const accordQuery = Accord.findById(sourceId)
    .populate('inventoryItem')

  if (session) accordQuery.session(session)

  const accord = await accordQuery

  if (!accord) {
    throw new Error('A selected Accord was not found')
  }

  const unit =
    accord.inventoryItem?.unit ||
    accord.unit ||
    'g'

  const factor = unitFactor[unit]

  if (!factor) {
    throw new Error(
      `Unsupported unit for Accord ${accord.name}: ${unit}`
    )
  }

  const available = Number(
    accord.inventoryItem?.quantity ??
    accord.currentStock ??
    0
  )

  if (quantity > available) {
    throw new Error(
      `Insufficient stock for Accord ${accord.name}. Available: ${available} ${unit}`
    )
  }

  return {
    sourceType,
    materialId: undefined,
    accordId: accord._id,
    materialName: accord.name,
    quantity,
    unit,
    quantityInBaseUnit: quantity * factor,
    isDiluent: false,
  }
}

// ----------------------------------------------------
// BUILD FORMULA INGREDIENTS AND PERCENTAGES
// ----------------------------------------------------

const buildIngredients = async (inputs, session = null) => {
  if (!Array.isArray(inputs) || inputs.length < 2) {
    throw new Error(
      'A Formula requires at least two ingredients'
    )
  }

  const snapshots = []
  const seen = new Set()

  for (const input of inputs) {
    const snapshot = await getSourceSnapshot(input, session)

    const uniqueKey = `${snapshot.sourceType}:${getId(
      snapshot.sourceType === 'Accord'
        ? snapshot.accordId
        : snapshot.materialId
    )}`

    if (seen.has(uniqueKey)) {
      throw new Error(
        'Select each Material or Accord only once'
      )
    }

    seen.add(uniqueKey)
    snapshots.push(snapshot)
  }

  const totalEquivalent = snapshots.reduce(
    (sum, item) => sum + item.quantityInBaseUnit,
    0
  )

  const nonDiluentEquivalent = snapshots
    .filter((item) => !item.isDiluent)
    .reduce(
      (sum, item) => sum + item.quantityInBaseUnit,
      0
    )

  if (totalEquivalent <= 0) {
    throw new Error(
      'Formula ingredient total must be greater than zero'
    )
  }

  if (nonDiluentEquivalent <= 0) {
    throw new Error(
      'A Formula must contain at least one non-solvent ingredient'
    )
  }

  return snapshots.map((item) => {
    const relativePercent =
      (item.quantityInBaseUnit / nonDiluentEquivalent) * 100

    const absolutePercent =
      (item.quantityInBaseUnit / totalEquivalent) * 100

    return {
      ...item,
      relativePercent: round4(relativePercent),
      absolutePercent: round4(absolutePercent),
      percentage: round4(absolutePercent),
    }
  })
}

// ----------------------------------------------------
// STOCK STATUS
// ----------------------------------------------------

const getStockStatus = (quantity, reorderLevel = 0) => {
  if (quantity <= 0) return 'Out of Stock'
  if (quantity <= reorderLevel) return 'Low Stock'
  return 'Available'
}

// ----------------------------------------------------
// DEDUCT FORMULA TRIAL INGREDIENTS
// ----------------------------------------------------

const deductFormulaIngredients = async ({
  ingredients,
  formulaName,
  userId,
  session,
}) => {
  for (const ingredient of ingredients) {
    const quantity = Number(ingredient.quantity)

    // MATERIAL DEDUCTION
    if (ingredient.sourceType === 'Material') {
      const material = await Material.findById(
        ingredient.materialId
      ).session(session)

      if (!material) {
        throw new Error(
          `Material not found: ${ingredient.materialName}`
        )
      }

      let inventory = material.inventoryItem
        ? await Entity.findById(
            material.inventoryItem
          ).session(session)
        : null

      // Recover missing inventory link.
      if (!inventory) {
        inventory = await Entity.findOne({
          'data.materialId': String(material._id),
        }).session(session)
      }

      if (!inventory) {
        throw new Error(
          `Inventory record not found for Material: ${material.name}`
        )
      }

      if (
        inventory.unit &&
        inventory.unit !== ingredient.unit
      ) {
        throw new Error(
          `Unit mismatch for Material: ${material.name}`
        )
      }

      const available = Number(inventory.quantity || 0)

      if (quantity > available) {
        throw new Error(
          `Insufficient stock for ${material.name}. Available: ${available} ${ingredient.unit}`
        )
      }

      const newBalance = round4(available - quantity)

      // Update Inventory.
      inventory.quantity = newBalance
      inventory.status = getStockStatus(
        newBalance,
        Number(inventory.reorderLevel || 0)
      )

      await inventory.save({ session })

      // Synchronise Material.
      material.inventoryItem = inventory._id
      material.currentStock = newBalance

      await material.save({ session })

      // Material stock history.
      await MaterialStockTransaction.create(
        [
          {
            material: material._id,
            type: 'Formula Trial Deduction',
            quantity,
            balanceAfter: newBalance,
            note: `Used for Formula trial: ${formulaName}`,
            createdBy: userId,
          },
        ],
        { session }
      )

      // Inventory stock history.
      await StockTransaction.create(
        [
          {
            inventoryItem: inventory._id,
            type: 'Formula Trial Deduction',
            quantity,
            balanceAfter: newBalance,
            note: `Used for Formula trial: ${formulaName}`,
            createdBy: userId,
          },
        ],
        { session }
      )

      continue
    }

    // ACCORD DEDUCTION
    const accord = await Accord.findById(
      ingredient.accordId
    ).session(session)

    if (!accord) {
      throw new Error(
        `Accord not found: ${ingredient.materialName}`
      )
    }

    let inventory = accord.inventoryItem
      ? await Entity.findById(
          accord.inventoryItem
        ).session(session)
      : null

    // Recover missing inventory link.
    if (!inventory) {
      inventory = await Entity.findOne({
        'data.accordId': String(accord._id),
      }).session(session)
    }

    if (!inventory) {
      throw new Error(
        `Inventory record not found for Accord: ${accord.name}`
      )
    }

    if (
      inventory.unit &&
      inventory.unit !== ingredient.unit
    ) {
      throw new Error(
        `Unit mismatch for Accord: ${accord.name}`
      )
    }

    const available = Number(inventory.quantity || 0)

    if (quantity > available) {
      throw new Error(
        `Insufficient stock for Accord ${accord.name}. Available: ${available} ${ingredient.unit}`
      )
    }

    const newBalance = round4(available - quantity)

    // Update Accord Inventory.
    inventory.quantity = newBalance
    inventory.status = getStockStatus(
      newBalance,
      Number(inventory.reorderLevel || 0)
    )

    await inventory.save({ session })

    // Synchronise Accord.
    accord.inventoryItem = inventory._id
    accord.currentStock = newBalance

    await accord.save({ session })

    // Accord inventory stock history.
    await StockTransaction.create(
      [
        {
          inventoryItem: inventory._id,
          type: 'Formula Trial Deduction',
          quantity,
          balanceAfter: newBalance,
          note: `Used for Formula trial: ${formulaName}`,
          createdBy: userId,
        },
      ],
      { session }
    )
  }
}

// ----------------------------------------------------
// FORMULA RESPONSE
// ----------------------------------------------------

const formulaResponse = (formula) => {
  if (!formula) return formula

  const data = formula.toObject
    ? formula.toObject()
    : formula

  const current = getCurrentVersion(data)

  return {
    ...data,
    currentIngredients: current?.ingredients || [],
    currentProcess: current?.process || '',
    currentYieldTarget: current?.yieldTarget ?? null,
    currentYieldUnit: current?.yieldUnit || 'g',
    currentVersionName:
      current?.versionName || `Version ${current?.version || 1}`,
    currentVersionChangeNotes: current?.changeNotes || '',
  }
}

// ----------------------------------------------------
// LIST FORMULAS
// ----------------------------------------------------

router.get('/', async (req, res) => {
  try {
    const rows = await populateFormula(
      Formula.find()
        .sort({ updatedAt: -1 })
        .limit(500)
    )

    res.json(rows.map(formulaResponse))
  } catch (error) {
    res.status(500).json({
      message: error.message,
    })
  }
})

// ----------------------------------------------------
// FIND SIMILAR FORMULAS
// ----------------------------------------------------

const getIngredientKey = (item) => {
  const sourceType =
    item.sourceType === 'Accord' || item.accordId
      ? 'Accord'
      : 'Material'

  const sourceId =
    sourceType === 'Accord'
      ? getId(item.accordId)
      : getId(item.materialId)

  return `${sourceType}:${sourceId}`
}

const getIngredientPercent = (item) =>
  Number(item.absolutePercent ?? item.percentage ?? 0)

const getIngredientDisplayName = (item) =>
  item.materialId?.name ||
  item.accordId?.name ||
  item.materialName ||
  'Unknown ingredient'

const compareFormulaIngredients = (
  currentIngredients,
  candidateIngredients
) => {
  const currentMap = new Map(
    currentIngredients.map((item) => [
      getIngredientKey(item),
      item,
    ])
  )

  const candidateMap = new Map(
    candidateIngredients.map((item) => [
      getIngredientKey(item),
      item,
    ])
  )

  const allKeys = new Set([
    ...currentMap.keys(),
    ...candidateMap.keys(),
  ])

  const sharedKeys = [...currentMap.keys()].filter((key) =>
    candidateMap.has(key)
  )

  const unionCount = allKeys.size

  const ingredientOverlap =
    unionCount === 0 ? 0 : sharedKeys.length / unionCount

  let percentageSimilarity = 0

  if (unionCount > 0) {
    let totalSimilarity = 0

    for (const key of allKeys) {
      const currentPercent = getIngredientPercent(
        currentMap.get(key) || {}
      )

      const candidatePercent = getIngredientPercent(
        candidateMap.get(key) || {}
      )

      const difference = Math.abs(
        currentPercent - candidatePercent
      )

      totalSimilarity += Math.max(0, 1 - difference / 100)
    }

    percentageSimilarity = totalSimilarity / unionCount
  }

  const similarityScore =
    (ingredientOverlap * 70) +
    (percentageSimilarity * 30)

  const matchedIngredients = sharedKeys.map((key) => {
    const currentItem = currentMap.get(key)
    const candidateItem = candidateMap.get(key)

    const currentPercent = getIngredientPercent(currentItem)
    const candidatePercent = getIngredientPercent(candidateItem)

    return {
      name: getIngredientDisplayName(currentItem),
      sourceType:
        currentItem.sourceType ||
        (currentItem.accordId ? 'Accord' : 'Material'),

      currentQuantity: Number(currentItem.quantity || 0),
      candidateQuantity: Number(candidateItem.quantity || 0),
      currentUnit: currentItem.unit || '',
      candidateUnit: candidateItem.unit || '',

      currentPercent: round4(currentPercent),
      candidatePercent: round4(candidatePercent),
      difference: round4(
        Math.abs(currentPercent - candidatePercent)
      ),
    }
  })

  const onlyCurrentItems = [...currentMap.entries()]
    .filter(([key]) => !candidateMap.has(key))
    .map(([, item]) => ({
      name: getIngredientDisplayName(item),
      sourceType:
        item.sourceType || (item.accordId ? 'Accord' : 'Material'),
      quantity: Number(item.quantity || 0),
      unit: item.unit || '',
      percentage: round4(getIngredientPercent(item)),
    }))

  const onlyCandidateItems = [...candidateMap.entries()]
    .filter(([key]) => !currentMap.has(key))
    .map(([, item]) => ({
      name: getIngredientDisplayName(item),
      sourceType:
        item.sourceType || (item.accordId ? 'Accord' : 'Material'),
      quantity: Number(item.quantity || 0),
      unit: item.unit || '',
      percentage: round4(getIngredientPercent(item)),
    }))

  const sharedMaterials = matchedIngredients.filter(
    (item) => item.sourceType !== 'Accord'
  )

  const sharedAccords = matchedIngredients.filter(
    (item) => item.sourceType === 'Accord'
  )

  const onlyMaterialsInCurrent = onlyCurrentItems.filter(
    (item) => item.sourceType !== 'Accord'
  )

  const onlyAccordsInCurrent = onlyCurrentItems.filter(
    (item) => item.sourceType === 'Accord'
  )

  const onlyMaterialsInCandidate = onlyCandidateItems.filter(
    (item) => item.sourceType !== 'Accord'
  )

  const onlyAccordsInCandidate = onlyCandidateItems.filter(
    (item) => item.sourceType === 'Accord'
  )

  return {
    similarity: round4(similarityScore),
    ingredientOverlap: round4(ingredientOverlap * 100),
    percentageSimilarity: round4(percentageSimilarity * 100),
    sharedIngredientCount: sharedKeys.length,
    totalIngredientCount: unionCount,

    matchedIngredients,
    sharedMaterials,
    sharedAccords,

    onlyInCurrent: onlyCurrentItems,
    onlyInCandidate: onlyCandidateItems,

    onlyMaterialsInCurrent,
    onlyAccordsInCurrent,
    onlyMaterialsInCandidate,
    onlyAccordsInCandidate,
  }
}

router.get('/:id/similar', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Formula ID',
      })
    }

    const currentFormula = await populateFormula(
      Formula.findById(req.params.id)
    )

    if (!currentFormula) {
      return res.status(404).json({
        message: 'Formula not found',
      })
    }

    const currentVersion = getCurrentVersion(currentFormula)
    const currentIngredients = currentVersion?.ingredients || []

    if (currentIngredients.length === 0) {
      return res.json({
        formulaId: currentFormula._id,
        matches: [],
        message: 'This Formula has no ingredients to compare.',
      })
    }

    // Store the selected Formula ID as a string for reliable comparison.
    const currentFormulaId = String(currentFormula._id)

    // Exclude the selected Formula using its MongoDB ID.
    const otherFormulas = await populateFormula(
      Formula.find({
        _id: { $nin: [currentFormula._id] },
        status: { $ne: 'archived' },
      }).limit(500)
    )

    // Defensive check: exclude the selected Formula again by ID.
    const matches = otherFormulas
      .filter(
        (candidate) =>
          String(candidate._id) !== currentFormulaId
      )
      .map((candidate) => {
        const candidateVersion = getCurrentVersion(candidate)
        const candidateIngredients =
          candidateVersion?.ingredients || []

        if (candidateIngredients.length === 0) {
          return null
        }

        const comparison = compareFormulaIngredients(
          currentIngredients,
          candidateIngredients
        )

        return {
          formulaId: candidate._id,
          name: candidate.name,
          code: candidate.code || '',
          product: candidate.product || '',
          currentVersion: candidate.currentVersion || 1,
          ...comparison,
        }
      })
      .filter(
        (item) =>
          item &&
          item.similarity > 0 &&
          String(item.formulaId) !== currentFormulaId
      )
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 10)

    res.json({
      formulaId: currentFormula._id,
      formulaName: currentFormula.name,
      matches,
    })
  } catch (error) {
    res.status(500).json({
      message: error.message,
    })
  }
})

// ----------------------------------------------------
// GET FORMULA DETAILS AND ALL VERSIONS
// ----------------------------------------------------

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Formula ID',
      })
    }

    const formula = await populateFormula(
      Formula.findById(req.params.id)
    )

    if (!formula) {
      return res.status(404).json({
        message: 'Formula not found',
      })
    }

    res.json(formulaResponse(formula))
  } catch (error) {
    res.status(500).json({
      message: error.message,
    })
  }
})

// ----------------------------------------------------
// CREATE FORMULA AND DEDUCT TRIAL STOCK
// ----------------------------------------------------

router.post('/', async (req, res) => {
  const session = await mongoose.startSession()

  try {
    const name = String(req.body.name || '').trim()

    if (!name) {
      return res.status(400).json({
        message: 'Formula name is required',
      })
    }

    const yieldTarget =
      req.body.yieldTarget === '' ||
      req.body.yieldTarget == null
        ? undefined
        : Number(req.body.yieldTarget)

    if (
      yieldTarget !== undefined &&
      (!Number.isFinite(yieldTarget) || yieldTarget <= 0)
    ) {
      return res.status(400).json({
        message: 'Yield target must be greater than zero',
      })
    }

    let createdFormulaId = null

    await session.withTransaction(async () => {
      // Build and validate ingredient snapshots.
      const ingredients = await buildIngredients(
        req.body.ingredients,
        session
      )

      // Deduct trial stock and record transactions.
      await deductFormulaIngredients({
        ingredients,
        formulaName: name,
        userId: req.user?._id,
        session,
      })

      // Create Formula after successful deductions.
      const [formula] = await Formula.create(
        [
          {
            name,
            code: String(req.body.code || '').trim(),
            product: String(req.body.product || '').trim(),
            status:
              req.body.status === 'archived'
                ? 'archived'
                : 'active',
            currentVersion: 1,
            notes: req.body.notes || '',
            versions: [
              {
                version: 1,
                versionName:
                  String(req.body.versionName || '').trim() ||
                  'Version 1',
                changeNotes: req.body.changeNotes || '',
                ingredients,
                process: req.body.process || '',
                yieldTarget,
                yieldUnit: req.body.yieldUnit || 'g',
                createdBy: req.user?._id,
              },
            ],
          },
        ],
        { session }
      )

      createdFormulaId = formula._id
    })

    const created = await populateFormula(
      Formula.findById(createdFormulaId)
    )

    res.status(201).json(formulaResponse(created))
  } catch (error) {
    res.status(400).json({
      message: error.message,
    })
  } finally {
    await session.endSession()
  }
})

// ----------------------------------------------------
// UPDATE FORMULA METADATA / CREATE NEW VERSION
// NO STOCK DEDUCTION HERE
// ----------------------------------------------------

router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Formula ID',
      })
    }

    const formula = await Formula.findById(req.params.id)

    if (!formula) {
      return res.status(404).json({
        message: 'Formula not found',
      })
    }

    if (req.body.name !== undefined) {
      const name = String(req.body.name || '').trim()

      if (!name) {
        return res.status(400).json({
          message: 'Formula name is required',
        })
      }

      formula.name = name
    }

    if (req.body.code !== undefined) {
      formula.code = String(req.body.code || '').trim()
    }

    if (req.body.product !== undefined) {
      formula.product = String(req.body.product || '').trim()
    }

    if (req.body.status !== undefined) {
      formula.status = req.body.status
    }

    if (req.body.notes !== undefined) {
      formula.notes = req.body.notes
    }

    const hasVersionChanges =
      req.body.ingredients !== undefined ||
      req.body.process !== undefined ||
      req.body.yieldTarget !== undefined ||
      req.body.yieldUnit !== undefined ||
      req.body.versionName !== undefined ||
      req.body.changeNotes !== undefined

    if (hasVersionChanges) {
      const current = getCurrentVersion(formula)

      // This only validates and saves a recipe version.
      // It does not deduct stock again.
      const ingredients =
        req.body.ingredients !== undefined
          ? await buildIngredients(req.body.ingredients)
          : current?.ingredients || []

      const yieldTarget =
        req.body.yieldTarget === undefined
          ? current?.yieldTarget
          : req.body.yieldTarget === '' ||
              req.body.yieldTarget == null
            ? undefined
            : Number(req.body.yieldTarget)

      if (
        yieldTarget !== undefined &&
        (!Number.isFinite(yieldTarget) || yieldTarget <= 0)
      ) {
        return res.status(400).json({
          message: 'Yield target must be greater than zero',
        })
      }

      const nextVersion = formula.versions.length
        ? Math.max(
            ...formula.versions.map(
              (item) => Number(item.version || 0)
            )
          ) + 1
        : 1

      formula.versions.push({
        version: nextVersion,
        versionName:
          String(req.body.versionName || '').trim() ||
          `Version ${nextVersion}`,
        changeNotes: req.body.changeNotes || '',
        ingredients,
        process:
          req.body.process === undefined
            ? current?.process || ''
            : req.body.process,
        yieldTarget,
        yieldUnit:
          req.body.yieldUnit ||
          current?.yieldUnit ||
          'g',
        createdBy: req.user?._id,
        createdAt: new Date(),
      })

      formula.currentVersion = nextVersion
    }

    await formula.save()

    const updated = await populateFormula(
      Formula.findById(formula._id)
    )

    res.json(formulaResponse(updated))
  } catch (error) {
    res.status(400).json({
      message: error.message,
    })
  }
})

// ----------------------------------------------------
// DELETE FORMULA
// ----------------------------------------------------

router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Formula ID',
      })
    }

    const formula = await Formula.findById(req.params.id)

    if (!formula) {
      return res.status(404).json({
        message: 'Formula not found',
      })
    }

    const possibleFormulaPaths = Object.keys(
      Batch.schema.paths
    ).filter((path) =>
      /(^|\.)(formula|formulaId)$/i.test(path)
    )

    for (const path of possibleFormulaPaths) {
      const used = await Batch.exists({
        [path]: formula._id,
      })

      if (used) {
        return res.status(409).json({
          message:
            'This Formula is already used in Production and cannot be deleted.',
        })
      }
    }

    await Formula.findByIdAndDelete(formula._id)

    res.json({
      message: 'Formula deleted successfully',
    })
  } catch (error) {
    res.status(500).json({
      message: error.message,
    })
  }
})

export default router
