
import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import multer from 'multer'
import { protect } from '../middleware/auth.js'
import { crud } from '../controllers/crudController.js'

import Material from '../models/Material.js'
import MaterialCategory from '../models/MaterialCategory.js'
import Accord from '../models/Accord.js'

import Formula from '../models/Formula.js'
import Batch from '../models/Batch.js'
import Finance from '../models/Finance.js'
import Evaluation from '../models/Evaluation.js'
import Document from '../models/Document.js'
import Entity from '../models/Entity.js'
import StockTransaction from '../models/StockTransaction.js'

/*
 * =========================================================
 * PRIVATE SDS FILE STORAGE
 * =========================================================
 */

const SDS_DIRECTORY = path.resolve(
  process.cwd(),
  'private_uploads',
  'sds'
)

fs.mkdirSync(SDS_DIRECTORY, { recursive: true })

const sdsStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, SDS_DIRECTORY)
  },

  filename: (_req, _file, callback) => {
    callback(null, `${crypto.randomUUID()}.pdf`)
  },
})

const uploadSDS = multer({
  storage: sdsStorage,

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, callback) => {
    const isPDF =
      file.mimetype === 'application/pdf' &&
      path.extname(file.originalname).toLowerCase() === '.pdf'

    if (!isPDF) {
      return callback(
        new Error('Only PDF files are allowed for SDS.')
      )
    }

    callback(null, true)
  },
})

const handleSDSUpload = (req, res, next) => {
  uploadSDS.single('sds')(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message || 'SDS upload failed',
      })
    }

    next()
  })
}

const isValidPDF = async (filePath) => {
  const handle = await fs.promises.open(filePath, 'r')

  try {
    const buffer = Buffer.alloc(5)

    await handle.read(buffer, 0, 5, 0)

    return buffer.toString() === '%PDF-'
  } finally {
    await handle.close()
  }
}

const deleteSDSFile = async (storageName) => {
  if (!storageName) return

  const safeName = path.basename(storageName)

  await fs.promises.unlink(
    path.join(SDS_DIRECTORY, safeName)
  ).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
}

/*
 * =========================================================
 * INVENTORY HELPERS
 * =========================================================
 */

const prepareInventory = (data) => {
  const quantity = Number(data.quantity || 0)
  const reorderLevel = Number(data.reorderLevel || 0)

  data.quantity = quantity
  data.reorderLevel = reorderLevel

  if (!data.unit) {
    data.unit = 'g'
  }

  if (quantity <= 0) {
    data.status = 'Out of Stock'
  } else if (quantity <= reorderLevel) {
    data.status = 'Low Stock'
  } else {
    data.status = 'Available'
  }

  return data
}

const configs = {
  formulas: [Formula],
  production: [Batch],

  finance: [
    Finance,
    {
      filter: (req) =>
        req.query.type
          ? { type: req.query.type }
          : {},
    },
  ],

  evaluation: [
    Evaluation,
    {
      filter: (req) =>
        req.query.type
          ? { type: req.query.type }
          : {},
    },
  ],

  documents: [
    Document,
    {
      filter: (req) =>
        req.query.type
          ? { type: req.query.type }
          : {},
    },
  ],

  suppliers: [
    Entity,
    {
      filter: () => ({
        category: 'Supplier',
      }),
    },
  ],

  products: [
    Entity,
    {
      filter: () => ({
        category: 'Product',
      }),
    },
  ],

  'knowledge-base': [
    Entity,
    {
      filter: () => ({
        category: 'Knowledge',
      }),
    },
  ],

  experiments: [
    Entity,
    {
      filter: () => ({
        category: 'Experiment',
      }),
    },
  ],
}

export function buildCrudRoutes() {
  const root = Router()

  root.use(protect)

  /*
   * =========================================================
   * INVENTORY
   * =========================================================
   */

  const inventory = Router()

  inventory.get('/', async (req, res) => {
    try {
      const rows = await Entity.find({
        category: {
          $in: [
            'Raw Material',
            'Packaging',
            'Finished Product',
          ],
        },
      })
        .sort({ createdAt: -1 })
        .limit(500)

      res.json(rows)
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  /*
   * IMPORTANT:
   * stock-history must come before /:id
   */

  inventory.get(
    '/:id/stock-history',
    async (req, res) => {
      try {
        const rows =
          await StockTransaction.find({
            inventoryItem: req.params.id,
          })
            .sort({ createdAt: -1 })
            .limit(500)

        res.json(rows)
      } catch (e) {
        res.status(500).json({
          message: e.message,
        })
      }
    }
  )

  inventory.post(
    '/:id/stock',
    async (req, res) => {
      try {
        const quantity = Number(
          req.body.quantity
        )

        if (
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
          return res.status(400).json({
            message:
              'Stock quantity must be greater than 0',
          })
        }

        const item =
          await Entity.findById(req.params.id)

        if (!item) {
          return res.status(404).json({
            message:
              'Inventory item not found',
          })
        }

        const newQuantity =
          Number(item.quantity || 0) +
          quantity

        const reorderLevel =
          Number(item.reorderLevel || 0)

        item.quantity = newQuantity

        if (newQuantity <= 0) {
          item.status = 'Out of Stock'
        } else if (
          newQuantity <= reorderLevel
        ) {
          item.status = 'Low Stock'
        } else {
          item.status = 'Available'
        }

        await item.save()
        await syncLinkedMaterialStock(item)

        const transaction =
          await StockTransaction.create({
            inventoryItem: item._id,
            type: 'Stock In',
            quantity,
            balanceAfter: newQuantity,
            note: 'Manual stock addition',
            createdBy: req.user._id,
          })

        res.status(201).json({
          item,
          transaction,
        })
      } catch (e) {
        res.status(400).json({
          message: e.message,
        })
      }
    }
  )

  inventory.get(
    '/:id',
    async (req, res) => {
      try {
        const row =
          await Entity.findById(req.params.id)

        if (!row) {
          return res.status(404).json({
            message: 'Record not found',
          })
        }

        res.json(row)
      } catch (e) {
        res.status(500).json({
          message: e.message,
        })
      }
    }
  )

  inventory.post(
    '/',
    async (req, res) => {
      try {
        const data = prepareInventory({
          ...req.body,
          createdBy: req.user._id,
        })

        const row =
          await Entity.create(data)

        if (row.quantity > 0) {
          await StockTransaction.create({
            inventoryItem: row._id,
            type: 'Opening Stock',
            quantity: row.quantity,
            balanceAfter: row.quantity,
            note: 'Opening inventory quantity',
            createdBy: req.user._id,
          })
        }

        res.status(201).json(row)
      } catch (e) {
        res.status(400).json({
          message: e.message,
        })
      }
    }
  )

  inventory.put(
    '/:id',
    async (req, res) => {
      try {
        const data =
          prepareInventory({
            ...req.body,
          })

        const row =
          await Entity.findByIdAndUpdate(
            req.params.id,
            data,
            {
              new: true,
              runValidators: true,
            }
          )

        if (!row) {
          return res.status(404).json({
            message: 'Record not found',
          })
        }

        await syncLinkedMaterialStock(row)

        res.json(row)
      } catch (e) {
        res.status(400).json({
          message: e.message,
        })
      }
    }
  )

  inventory.delete('/:id', async (req, res) => {
    try {
      const item = await Entity.findById(
        req.params.id
      )

      if (!item) {
        return res.status(404).json({
          message: 'Inventory item not found',
        })
      }

      await StockTransaction.deleteMany({
        inventoryItem: item._id,
      })

      await Entity.findByIdAndDelete(
        item._id
      )

      await unlinkMaterialFromInventory(item)

      res.json({
        message: 'Deleted',
      })
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  root.use('/inventory', inventory)

  /*
   * =========================================================
   * PACKAGING
   * Packaging items are also Inventory records.
   * =========================================================
   */

  const packaging = Router()

  const packagingUnits = [
    'pcs',
    'box',
    'carton',
    'roll',
    'set',
    'bundle',
    'sheet',
    'pair',
    'dozen',
    'm',
    'cm',
  ]

  const discretePackagingUnits = [
    'pcs',
    'box',
    'carton',
    'roll',
    'set',
    'bundle',
    'sheet',
    'pair',
    'dozen',
  ]

  const formatPackaging = (row) => {
    const item = row.toObject
      ? row.toObject()
      : row

    const details = item.data || {}

    return {
      ...item,
      type: details.type || 'Other',
      supplier: details.supplier || '',
      costPerUnit: Number(details.costPerUnit || 0),
      capacity: details.capacity || '',
      material: details.material || '',
      dimensions: details.dimensions || '',
      color: details.color || '',
      neckSize: details.neckSize || '',
    }
  }

  const buildPackagingData = (
    body,
    quantity,
    existingData = {}
  ) => {
    const name = String(body.name || '').trim()
    const unit = String(body.unit || 'pcs')

    if (!name) {
      throw new Error('Packaging item name is required')
    }

    if (!packagingUnits.includes(unit)) {
      throw new Error('Invalid packaging unit')
    }

    const stock = Number(quantity ?? 0)
    const reorderLevel = Number(body.reorderLevel || 0)
    const costPerUnit = Number(body.costPerUnit || 0)

    if (!Number.isFinite(stock) || stock < 0) {
      throw new Error('Invalid stock quantity')
    }

    if (
      discretePackagingUnits.includes(unit) &&
      !Number.isInteger(stock)
    ) {
      throw new Error(`${unit} quantity must be a whole number`)
    }

    if (
      !Number.isFinite(reorderLevel) ||
      reorderLevel < 0
    ) {
      throw new Error('Invalid reorder level')
    }

    if (
      !Number.isFinite(costPerUnit) ||
      costPerUnit < 0
    ) {
      throw new Error('Invalid cost per unit')
    }

    return prepareInventory({
      name,
      code: String(body.code || '').trim(),
      category: 'Packaging',
      quantity: stock,
      unit,
      reorderLevel,
      description: body.description || '',
      notes: body.notes || '',

      data: {
        ...existingData,
        type: body.type || 'Other',
        supplier: body.supplier || '',
        costPerUnit,
        capacity: body.capacity || '',
        material: body.material || '',
        dimensions: body.dimensions || '',
        color: body.color || '',
        neckSize: body.neckSize || '',
      },
    })
  }

  // GET ALL PACKAGING
  packaging.get('/', async (req, res) => {
    try {
      const rows = await Entity.find({
        category: 'Packaging',
      })
        .sort({ createdAt: -1 })
        .limit(500)

      res.json(rows.map(formatPackaging))
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  // GET ONE PACKAGING ITEM
  packaging.get('/:id', async (req, res) => {
    try {
      const row = await Entity.findOne({
        _id: req.params.id,
        category: 'Packaging',
      })

      if (!row) {
        return res.status(404).json({
          message: 'Packaging item not found',
        })
      }

      res.json(formatPackaging(row))
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  // CREATE PACKAGING
  packaging.post('/', async (req, res) => {
    try {
      const quantity = Number(req.body.quantity ?? 0)

      const data = buildPackagingData(
        req.body,
        quantity
      )

      const row = await Entity.create({
        ...data,
        createdBy: req.user._id,
      })

      if (quantity > 0) {
        await StockTransaction.create({
          inventoryItem: row._id,
          type: 'Opening Stock',
          quantity,
          balanceAfter: quantity,
          note: 'Opening packaging stock',
          createdBy: req.user._id,
        })
      }

      res.status(201).json(formatPackaging(row))
    } catch (e) {
      res.status(400).json({
        message: e.message,
      })
    }
  })

  // UPDATE PACKAGING
  packaging.put('/:id', async (req, res) => {
    try {
      const row = await Entity.findOne({
        _id: req.params.id,
        category: 'Packaging',
      })

      if (!row) {
        return res.status(404).json({
          message: 'Packaging item not found',
        })
      }

      const newUnit = String(req.body.unit || row.unit)

      // Don't silently change the unit of existing stock.
      if (
        newUnit !== row.unit &&
        Number(row.quantity || 0) > 0
      ) {
        return res.status(400).json({
          message:
            'Cannot change the unit while stock exists. Use up the stock first.',
        })
      }

      const quantity = Number(row.quantity || 0)

      const data = buildPackagingData(
        {
          ...formatPackaging(row),
          ...req.body,
          unit: newUnit,
        },
        quantity,
        row.data || {}
      )

      row.set(data)
      await row.save()

      res.json(formatPackaging(row))
    } catch (e) {
      res.status(400).json({
        message: e.message,
      })
    }
  })

  // DELETE PACKAGING
  packaging.delete('/:id', async (req, res) => {
    try {
      const row = await Entity.findOne({
        _id: req.params.id,
        category: 'Packaging',
      })

      if (!row) {
        return res.status(404).json({
          message: 'Packaging item not found',
        })
      }

      await StockTransaction.deleteMany({
        inventoryItem: row._id,
      })

      await Entity.findByIdAndDelete(row._id)

      res.json({
        message: 'Packaging item deleted',
      })
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  root.use('/packaging', packaging)

  /*
   * =========================================================
   * MATERIAL CATEGORIES
   * =========================================================
   */

  const materialCategories =
    Router()

  materialCategories.get(
    '/',
    async (req, res) => {
      try {
        const rows =
          await MaterialCategory.find()
            .sort({ name: 1 })

        res.json(rows)
      } catch (e) {
        res.status(500).json({
          message: e.message,
        })
      }
    }
  )

  materialCategories.post(
    '/',
    async (req, res) => {
      try {
        const name = String(
          req.body.name || ''
        ).trim()

        const color = String(
          req.body.color || ''
        ).trim()

        if (!name) {
          return res.status(400).json({
            message:
              'Category name is required',
          })
        }

        if (!color) {
          return res.status(400).json({
            message:
              'Category color is required',
          })
        }

        const existing =
          await MaterialCategory.findOne({
            name,
          })

        if (existing) {
          return res.status(400).json({
            message:
              'Category already exists',
          })
        }

        const category =
          await MaterialCategory.create({
            name,
            color,
            createdBy: req.user._id,
          })

        res.status(201).json(category)
      } catch (e) {
        res.status(400).json({
          message: e.message,
        })
      }
    }
  )

  root.use(
    '/material-categories',
    materialCategories
  )

  /*
   * =========================================================
   * MATERIALS
   * =========================================================
   */

  const materials = Router()

  /*
   * GET ALL MATERIALS
   */

  materials.get('/', async (req, res) => {
    try {
      const rows = await Material.find()
        .populate('category')
        .sort({ createdAt: -1 })
        .limit(500)

      res.json(rows)
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  /*
   * VIEW / DOWNLOAD MATERIAL SDS
   * The parent router is protected by authentication.
   */

  materials.get('/:id/sds', async (req, res) => {
    try {
      const material = await Material.findById(req.params.id)

      if (!material || !material.sds?.storageName) {
        return res.status(404).json({
          message: 'SDS not found',
        })
      }

      if (material.isDiluted) {
        return res.status(404).json({
          message: 'SDS is not available for diluted materials',
        })
      }

      const storageName = path.basename(material.sds.storageName)
      const filePath = path.join(SDS_DIRECTORY, storageName)

      const originalName = path
        .basename(material.sds.originalName || 'SDS.pdf')
        .replace(/["\r\n]/g, '')

      res.setHeader('Content-Type', 'application/pdf')

      res.setHeader(
        'Content-Disposition',
        `${req.query.download === '1' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(originalName)}`
      )

      res.sendFile(filePath, (error) => {
        if (error && !res.headersSent) {
          res.status(error.statusCode || 404).json({
            message: 'Could not access SDS file',
          })
        }
      })
    } catch (error) {
      res.status(500).json({
        message: error.message,
      })
    }
  })

  /*
   * UPLOAD / REPLACE MATERIAL SDS
   */

  materials.post('/:id/sds', handleSDSUpload, async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: 'Please select a PDF file.',
        })
      }

      if (!(await isValidPDF(req.file.path))) {
        await deleteSDSFile(req.file.filename)

        return res.status(400).json({
          message: 'The uploaded file is not a valid PDF.',
        })
      }

      const material = await Material.findById(req.params.id)

      if (!material) {
        await deleteSDSFile(req.file.filename)

        return res.status(404).json({
          message: 'Material not found',
        })
      }

      if (material.isDiluted) {
        await deleteSDSFile(req.file.filename)

        return res.status(400).json({
          message: 'SDS upload is available only for original materials.',
        })
      }

      const oldStorageName = material.sds?.storageName

      material.sds = {
        storageName: req.file.filename,
        originalName: path.basename(req.file.originalname),
        mimeType: 'application/pdf',
        size: req.file.size,
        uploadedAt: new Date(),
      }

      await material.save()

      if (oldStorageName) {
        await deleteSDSFile(oldStorageName).catch(console.error)
      }

      res.json({
        message: 'SDS uploaded successfully',
        sds: material.sds,
      })
    } catch (error) {
      if (req.file) {
        await deleteSDSFile(req.file.filename).catch(console.error)
      }

      res.status(400).json({
        message: error.message || 'SDS upload failed',
      })
    }
  })

  /*
   * REMOVE MATERIAL SDS
   */

  materials.delete('/:id/sds', async (req, res) => {
    try {
      const material = await Material.findById(req.params.id)

      if (!material) {
        return res.status(404).json({
          message: 'Material not found',
        })
      }

      const oldStorageName = material.sds?.storageName

      if (!oldStorageName) {
        return res.status(404).json({
          message: 'SDS not found',
        })
      }

      material.sds = undefined
      await material.save()

      await deleteSDSFile(oldStorageName).catch(console.error)

      res.json({
        message: 'SDS removed successfully',
      })
    } catch (error) {
      res.status(400).json({
        message: error.message,
      })
    }
  })

  /*
   * GET ONE MATERIAL
   */

  materials.get('/:id', async (req, res) => {
    try {
      const row = await Material.findById(
        req.params.id
      )
        .populate('category')
        .populate('inventoryItem')

      if (!row) {
        return res.status(404).json({
          message: 'Material not found',
        })
      }

      res.json(row)
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  /*
   * CREATE MATERIAL + INVENTORY ITEM
   * Optional SDS upload is accepted only for original materials.
   */

  materials.post('/', handleSDSUpload, async (req, res) => {
    let materialId

    try {
      if (req.file && req.body.isDiluted === 'true') {
        await deleteSDSFile(req.file.filename)

        return res.status(400).json({
          message: 'SDS upload is available only for original materials.',
        })
      }

      if (req.file && !(await isValidPDF(req.file.path))) {
        await deleteSDSFile(req.file.filename)

        return res.status(400).json({
          message: 'The uploaded file is not a valid PDF.',
        })
      }

      const data = {
        ...req.body,
        inventoryItem: undefined,
        createdBy: req.user._id,
      }

      // SDS metadata is controlled by the upload middleware.
      delete data.sds

      if (req.file) {
        data.sds = {
          storageName: req.file.filename,
          originalName: path.basename(req.file.originalname),
          mimeType: 'application/pdf',
          size: req.file.size,
          uploadedAt: new Date(),
        }
      }

      const row = await Material.create(data)

      materialId = row._id

      await syncMaterialToInventory(
        row,
        req.user._id
      )

      const populated = await Material.findById(
        row._id
      ).populate('category')

      res.status(201).json(populated)
    } catch (e) {
      /*
       * Clean up partially created records if
       * material-to-inventory synchronization fails.
       */

      if (materialId) {
        try {
          const linkedItems = await Entity.find({
            'data.materialId': String(materialId),
          }).select('_id')

          const ids = linkedItems.map(
            (item) => item._id
          )

          if (ids.length) {
            await StockTransaction.deleteMany({
              inventoryItem: {
                $in: ids,
              },
            })

            await Entity.deleteMany({
              _id: {
                $in: ids,
              },
            })
          }

          await Material.findByIdAndDelete(
            materialId
          )
        } catch (cleanupError) {
          console.error(
            'Material creation cleanup failed:',
            cleanupError
          )
        }
      }

      if (req.file) {
        await deleteSDSFile(req.file.filename).catch(console.error)
      }

      res.status(400).json({
        message: e.message,
      })
    }
  })

  /*
   * UPDATE MATERIAL + ITS EXISTING INVENTORY ITEM
   */

  materials.put('/:id', async (req, res) => {
    try {
      const row = await Material.findById(
        req.params.id
      )

      if (!row) {
        return res.status(404).json({
          message: 'Material not found',
        })
      }

      const updates = {
        ...req.body,
      }

      // A material's unit is part of every Accord recipe snapshot.
      // Do not reinterpret existing recipe quantities by changing it.

      if (updates.unit && updates.unit !== row.unit) {
        const accordUsingMaterial = await Accord.findOne({
          'ingredients.material': row._id,
        }).select('name')

        if (accordUsingMaterial) {
          return res.status(409).json({
            message: `Cannot change the unit because this material is used in Accord "${accordUsingMaterial.name}". Edit or delete that Accord first.`,
          })
        }
      }

      // The relationship, owner and SDS are backend-controlled.
      delete updates.inventoryItem
      delete updates.createdBy
      delete updates.sds

      row.set(updates)

      await row.save()

      await syncMaterialToInventory(
        row,
        req.user._id
      )

      const populated = await Material.findById(
        row._id
      ).populate('category')

      res.json(populated)
    } catch (e) {
      res.status(400).json({
        message: e.message,
      })
    }
  })

  /*
   * DELETE MATERIAL AND ITS LINKED INVENTORY ITEM
   */

  materials.delete('/:id', async (req, res) => {
    try {
      const row = await Material.findById(
        req.params.id
      )

      if (!row) {
        return res.status(404).json({
          message: 'Material not found',
        })
      }

      const accordUsingMaterial = await Accord.findOne({
        'ingredients.material': row._id,
      }).select('name')

      if (accordUsingMaterial) {
        return res.status(409).json({
          message: `Cannot delete this material because it is used in Accord "${accordUsingMaterial.name}". Edit or delete that Accord first.`,
        })
      }

      let inventory = row.inventoryItem
        ? await Entity.findById(row.inventoryItem)
        : null

      if (!inventory) {
        inventory = await Entity.findOne({
          'data.materialId': String(row._id),
        })
      }

      if (inventory) {
        await StockTransaction.deleteMany({
          inventoryItem: inventory._id,
        })

        await Entity.findByIdAndDelete(
          inventory._id
        )
      }

      await Material.findByIdAndDelete(
        row._id
      )

      if (row.sds?.storageName) {
        await deleteSDSFile(row.sds.storageName).catch(console.error)
      }

      res.json({
        message:
          'Material and linked inventory item deleted',
      })
    } catch (e) {
      res.status(500).json({
        message: e.message,
      })
    }
  })

  root.use('/materials', materials)

  /*
   * =========================================================
   * GENERIC CRUD MODULES
   * =========================================================
   */

  for (
    const [
      name,
      [Model, options],
    ] of Object.entries(configs)
  ) {
    const router = Router()

    const controller = crud(
      Model,
      {
        ...(options || {}),
        createdBy: true,
      }
    )

    router.get(
      '/',
      controller.list
    )

    router.get(
      '/:id',
      controller.get
    )

    router.post(
      '/',
      controller.create
    )

    router.put(
      '/:id',
      controller.update
    )

    router.delete(
      '/:id',
      controller.remove
    )

    root.use(
      `/${name}`,
      router
    )
  }

  return root
}

/*
 * =========================================================
 * MATERIAL -> INVENTORY SYNCHRONIZATION
 * =========================================================
 */

const buildMaterialInventoryData = (
  material,
  quantity,
  existingData = {}
) => {
  const reorderLevel = Number(
    material.reorderLevel || 0
  )

  return prepareInventory({
    name: material.name,
    code: material.casNumber || '',
    category: 'Raw Material',
    quantity: Number(quantity || 0),
    unit: material.unit || 'g',
    reorderLevel,
    description: material.description || '',

    notes: material.supplier
      ? `Supplier: ${material.supplier}`
      : '',

    data: {
      ...existingData,

      materialId: String(material._id),
      casNumber: material.casNumber || '',
      supplier: material.supplier || '',
      costPerGram: Number(material.costPerGram || 0),
      ifraLimit: Number(material.ifraLimit || 0),
      euLimit: Number(material.euLimit || 0),
      bisLimit: Number(material.bisLimit || 0),
      boilingPoint: material.boilingPoint ?? null,
      date: material.date || null,
      fragranceNote: material.fragranceNote || '',
      odorImpact: material.odorImpact || '',
      odorSubstantivity: material.odorSubstantivity || '',
      recommendedDilution: material.recommendedDilution || '',
      solubleIn: material.solubleIn || '',
      molecularWeight: material.molecularWeight ?? null,

      // Dilution metadata
      isDiluted: Boolean(material.isDiluted),
      dilutedFrom: material.dilutedFrom || null,
      dilutionSolvent: material.dilutionSolvent || null,
      dilutionConcentration: material.dilutionConcentration ?? null,
      dilutionDate: material.dilutionDate || null,
      odorDescription: material.odorDescription || '',
      dilutionDetails: material.dilutionDetails || null,
    },
  })
}

/*
 * Create the linked inventory item if missing.
 * Otherwise, update its metadata without overwriting
 * the stock quantity managed by Inventory.
 */

const syncMaterialToInventory = async (
  material,
  userId
) => {
  const materialId = String(material._id)

  let inventory = material.inventoryItem
    ? await Entity.findById(material.inventoryItem)
    : null

  // Recover an existing link if the reference is missing.
  if (!inventory) {
    inventory = await Entity.findOne({
      'data.materialId': materialId,
    })
  }

  // First creation: use the material's opening stock.
  if (!inventory) {
    const quantity = Number(
      material.currentStock || 0
    )

    const inventoryData =
      buildMaterialInventoryData(
        material,
        quantity
      )

    inventory = await Entity.create({
      ...inventoryData,
      createdBy: userId,
    })

    material.inventoryItem = inventory._id
    material.currentStock = inventory.quantity

    await material.save()

    // Record opening stock when a positive quantity exists.
    if (quantity > 0) {
      await StockTransaction.create({
        inventoryItem: inventory._id,
        type: 'Opening Stock',
        quantity,
        balanceAfter: quantity,
        note: 'Opening stock synced from material',
        createdBy: userId,
      })
    }

    return inventory
  }

  // Existing inventory: preserve its current quantity.
  const existingQuantity = Number(
    inventory.quantity || 0
  )

  const inventoryData =
    buildMaterialInventoryData(
      material,
      existingQuantity,
      inventory.data || {}
    )

  Object.assign(inventory, inventoryData)

  inventory.quantity = existingQuantity

  await inventory.save()

  // Inventory is the source of truth for current stock.
  material.inventoryItem = inventory._id
  material.currentStock = existingQuantity

  await material.save()

  return inventory
}

/*
 * Mirror stock changes from Inventory back to Materials.
 */

const syncLinkedMaterialStock = async (item) => {
  const conditions = [
    { inventoryItem: item._id },
  ]

  if (item.data?.materialId) {
    conditions.push({
      _id: item.data.materialId,
    })
  }

  const material = await Material.findOne({
    $or: conditions,
  })

  if (!material) return

  material.inventoryItem = item._id
  material.currentStock = Number(
    item.quantity || 0
  )

  await material.save()
}

/*
 * If an inventory item is manually deleted,
 * leave its material record but remove the stale link.
 */

const unlinkMaterialFromInventory = async (item) => {
  const conditions = [
    { inventoryItem: item._id },
  ]

  if (item.data?.materialId) {
    conditions.push({
      _id: item.data.materialId,
    })
  }

  const material = await Material.findOne({
    $or: conditions,
  })

  if (!material) return

  material.inventoryItem = undefined
  material.currentStock = 0

  await material.save()
}
