import mongoose from 'mongoose'
const ingredient = new mongoose.Schema({
  materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
  materialName: String,
  percentage: { type: Number, min: 0, max: 100 },
  quantity: Number,
  unit: { type: String, default: 'g' }
}, { _id: false })

const version = new mongoose.Schema({
  version: { type: Number, default: 1 },
  ingredients: [ingredient],
  process: String,
  yieldTarget: Number,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
}, { _id: true })

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  code: String,
  product: String,
  status: { type: String, enum: ['active','archived'], default: 'active' },
  currentVersion: { type: Number, default: 1 },
  versions: [version],
  notes: String
}, { timestamps: true })

export default mongoose.model('Formula', schema)
