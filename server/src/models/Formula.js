
import mongoose from 'mongoose'

const ingredientSchema = new mongoose.Schema(
  {
    // Keeps compatibility with older Formula documents.
    sourceType: {
      type: String,
      enum: ['Material', 'Accord'],
      default: 'Material',
    },

    materialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
    },

    accordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Accord',
    },

    // Legacy display field retained; for Accord sources this stores the Accord name.
    materialName: String,

    quantity: {
      type: Number,
      min: 0,
      required: true,
    },

    unit: {
      type: String,
      enum: ['g', 'kg', 'ml', 'L', 'pcs'],
      default: 'g',
    },

    // 1 ml is treated as 1 g-equivalent for formula percentage calculations.
    quantityInBaseUnit: {
      type: Number,
      min: 0,
      default: 0,
    },

    isDiluent: {
      type: Boolean,
      default: false,
    },

    relativePercent: {
      type: Number,
      min: 0,
      max: 10000,
      default: 0,
    },

    absolutePercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    // Legacy percentage field retained as Absolute %.
    percentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  { _id: false }
)

ingredientSchema.pre('validate', function validateIngredientSource(next) {
  if (this.sourceType === 'Material' && !this.materialId) {
    return next(new Error('A Material ingredient must have materialId'))
  }

  if (this.sourceType === 'Accord' && !this.accordId) {
    return next(new Error('An Accord ingredient must have accordId'))
  }

  next()
})

const versionSchema = new mongoose.Schema(
  {
    version: { type: Number, default: 1 },

    // Display name for this specific formula version.
    versionName: {
      type: String,
      trim: true,
      default: '',
    },

    // Notes describing changes made in this version.
    changeNotes: {
      type: String,
      default: '',
    },

    ingredients: [ingredientSchema],
    process: String,
    yieldTarget: Number,
    yieldUnit: {
      type: String,
      enum: ['g', 'kg', 'ml', 'L', 'pcs'],
      default: 'g',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
)

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    product: String,
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
    },
    currentVersion: { type: Number, default: 1 },
    versions: { type: [versionSchema], default: [] },
    notes: String,
  },
  { timestamps: true }
)

export default mongoose.model('Formula', schema)
