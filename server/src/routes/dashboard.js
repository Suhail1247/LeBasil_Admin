import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import Material from '../models/Material.js'
import Formula from '../models/Formula.js'
import Batch from '../models/Batch.js'
import Finance from '../models/Finance.js'
import Product from '../models/Entity.js'

const router = Router()
router.use(protect)

router.get('/summary', async (req,res) => {
  const [materials, formulas, batches, sales, purchases, expenses, products, lowStock] = await Promise.all([
    Material.countDocuments(),
    Formula.countDocuments({ status:'active' }),
    Batch.countDocuments({ status: { $in:['planned','in-progress'] } }),
    Finance.aggregate([{ $match:{type:'sale'} },{$group:{_id:null,total:{$sum:'$amount'}}}]),
    Finance.aggregate([{ $match:{type:'purchase'} },{$group:{_id:null,total:{$sum:'$amount'}}}]),
    Finance.aggregate([{ $match:{type:'expense'} },{$group:{_id:null,total:{$sum:'$amount'}}}]),
    Product.countDocuments({category:'Product'}),
    Material.countDocuments({$expr:{$lte:['$currentStock','$reorderLevel']}})
  ])
  const revenue = sales[0]?.total || 0
  const costs = (purchases[0]?.total || 0) + (expenses[0]?.total || 0)
  res.json({
    materials, formulas, batches, products, lowStock,
    revenue, purchases:purchases[0]?.total || 0,
    expenses:expenses[0]?.total || 0,
    estimatedProfit: revenue - costs
  })
})

export default router
