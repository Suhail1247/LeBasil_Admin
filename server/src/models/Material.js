
import mongoose from 'mongoose'

const units = ['g', 'kg', 'ml', 'L', 'pcs']

const dilutionDetailsSchema = new mongoose.Schema(
  {
    baseQuantity: {
      type: Number,
      min: 0,
    },
    baseUnit: {
      type: String,
      enum: units,
    },
    solventQuantity: {
      type: Number,
      min: 0,
    },
    solventUnit: {
      type: String,
      enum: units,
    },
    finalQuantity: {
      type: Number,
      min: 0,
    },
    finalUnit: {
      type: String,
      enum: units,
    },
    odorDescription: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
)

const sdsSchema = new mongoose.Schema(
  {
    storageName: {
      type: String,
      trim: true,
    },
    originalName: {
      type: String,
      trim: true,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
    size: {
      type: Number,
      min: 0,
    },
    uploadedAt: {
      type: Date,
    },
  },
  { _id: false }
)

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
      enum: units,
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

    euLimit: {
      type: Number,
      min: 0,
      default: 0,
    },

    bisLimit: {
      type: Number,
      min: 0,
      default: 0,
    },

    boilingPoint: {
      type: Number,
      min: 0,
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

    // Optional Safety Data Sheet for original materials.
    sds: {
      type: sdsSchema,
      default: undefined,
    },

    // Dilution information
    isDiluted: {
      type: Boolean,
      default: false,
    },

    dilutedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      default: null,
    },

    dilutionSolvent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      default: null,
    },

    dilutionConcentration: {
      type: Number,
      min: 0,
      max: 100,
    },

    dilutionDate: {
      type: Date,
    },

    odorDescription: {
      type: String,
      trim: true,
    },

    dilutionDetails: {
      type: dilutionDetailsSchema,
      default: undefined,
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
