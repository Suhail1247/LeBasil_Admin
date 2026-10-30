import express from 'express'
import mongoose from 'mongoose'
import Material from '../models/Material.js'
import MaterialStockTransaction from '../models/MaterialStockTransaction.js'

const router = express.Router()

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
  const session = await mongoose.startSession()

  try {
    const quantity = Number(req.body.quantity)
    const note = req.body.note || ''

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
      await session.abortTransaction()

      return res.status(404).json({
        message: 'Material not found',
      })
    }

    const newBalance =
      Number(material.currentStock || 0) + quantity

    material.currentStock = newBalance

    await material.save({ session })

    const transaction =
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

    await session.commitTransaction()

    res.status(201).json({
      material,
      transaction: transaction[0],
    })
  } catch (e) {
    await session.abortTransaction()

    res.status(400).json({
      message: e.message,
    })
  } finally {
    session.endSession()
  }
})

export default router