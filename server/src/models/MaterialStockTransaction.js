
import mongoose from 'mongoose'

const schema = new mongoose.Schema(
  {
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: [
        'Opening Stock',
        'Stock In',
        'Production Deduction',
        'Formula Trial Deduction',
        'Adjustment',
        'Dilution Deduction',
        'Dilution Output',
      ],
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
    },

    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },

    note: {
      type: String,
      trim: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
)

export default mongoose.model(
  'MaterialStockTransaction',
  schema
)
