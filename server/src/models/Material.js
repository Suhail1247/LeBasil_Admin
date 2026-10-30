import mongoose from 'mongoose'

const schema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    casNumber: {
      type: String,
      trim: true,
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaterialCategory',
      required: true,
    },

    // Link to the corresponding inventory item
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Entity',
      default: null,
      index: true,
    },

    supplier: {
      type: String,
      trim: true,
    },

    unit: {
      type: String,
      enum: ['g', 'kg', 'ml', 'L', 'pcs'],
      default: 'g',
    },

    currentStock: {
      type: Number,
      min: 0,
      default: 0,
    },

    reorderLevel: {
      type: Number,
      min: 0,
      default: 0,
    },

    costPerGram: {
      type: Number,
      min: 0,
      default: 0,
    },

    ifraLimit: {
      type: Number,
      min: 0,
      default: 0,
    },

    date: {
      type: Date,
    },

    fragranceNote: {
      type: String,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    odorImpact: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
    },

    odorSubstantivity: {
      type: String,
      trim: true,
    },

    recommendedDilution: {
      type: String,
      trim: true,
    },

    solubleIn: {
      type: String,
      trim: true,
    },

    molecularWeight: {
      type: Number,
      min: 0,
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

export default mongoose.model('Material', schema)