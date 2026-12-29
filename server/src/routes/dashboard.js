
import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import Material from '../models/Material.js'
import Formula from '../models/Formula.js'
import Batch from '../models/Batch.js'
import Finance from '../models/Finance.js'
import Entity from '../models/Entity.js'

const router = Router()
router.use(protect)

router.get('/summary', async (req, res) => {
  try {
    const [
      materials,
      formulas,
      batches,
      sales,
      purchases,
      expenses,
      products,
      lowStock
    ] = await Promise.all([
      Material.countDocuments(),

      Formula.countDocuments({ status: 'active' }),

      Batch.countDocuments({
        status: { $in: ['planned', 'in-progress'] }
      }),

      Finance.aggregate([
        { $match: { type: 'sale' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),

      Finance.aggregate([
        { $match: { type: 'purchase' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),

      Finance.aggregate([
        { $match: { type: 'expense' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),

      Entity.countDocuments({ category: 'Product' }),

      // Count low-stock inventory records.
      Entity.countDocuments({
        category: {
          $in: [
            'Raw Material',
            'Packaging',
            'Finished Product'
          ]
        },
        $expr: {
          $lte: [
            { $ifNull: ['$quantity', 0] },
            { $ifNull: ['$reorderLevel', 0] }
          ]
        }
      })
    ])

    const revenue = sales[0]?.total || 0
    const costs =
      (purchases[0]?.total || 0) +
      (expenses[0]?.total || 0)

    res.json({
      materials,
      formulas,
      batches,
      products,
      lowStock,
      revenue,
      purchases: purchases[0]?.total || 0,
      expenses: expenses[0]?.total || 0,
      estimatedProfit: revenue - costs
    })
  } catch (error) {
    res.status(500).json({
      message: error.message
    })
  }
})

export default router
