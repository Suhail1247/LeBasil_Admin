import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  code: {
    type: String,
    trim: true
  },

  category: {
    type: String
  },

  status: {
    type: String,
    default: 'active'
  },

  description: String,

  notes: String,

  // Inventory fields
  quantity: {
    type: Number,
    min: 0,
    default: 0
  },

  unit: {
    type: String,
    enum: [
      'g',
      'kg',
      'ml',
      'L',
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
    ],
    default: 'g',
  },

  reorderLevel: {
    type: Number,
    min: 0,
    default: 0
  },

  data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }

}, {
  timestamps: true
})

export default mongoose.model('Entity', schema)