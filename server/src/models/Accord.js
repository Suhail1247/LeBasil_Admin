import mongoose from 'mongoose'

const ingredientSchema = new mongoose.Schema(
  {
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
    },
    materialName: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.000001,
    },
    unit: {
      type: String,
      enum: ['g', 'kg', 'ml', 'L', 'pcs'],
      required: true,
    },
    quantityInBaseUnit: {
      type: Number,
      required: true,
      min: 0.000001,
    },
    isDiluent: {
      type: Boolean,
      default: false,
    },
    relativePercent: {
      type: Number,
      required: true,
      min: 0,
    },
    absolutePercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
  },
  { _id: false }
)

const accordSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    ingredients: {
      type: [ingredientSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length >= 2,
        message: 'An Accord needs at least two ingredients',
      },
    },
    currentStock: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      enum: ['g', 'ml', 'pcs'],
      required: true,
    },
    // automatic = compatible ingredient dimensions; manual = mixed dimensions
    percentageMode: {
      type: String,
      enum: ['automatic', 'manual'],
      default: 'automatic',
    },
    isMixedUnit: {
      type: Boolean,
      default: false,
    },
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Entity',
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

export default mongoose.model('Accord', accordSchema)