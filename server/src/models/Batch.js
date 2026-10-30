import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  batchNo: { type: String, required: true, unique: true },
  product: String,
  formulaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Formula' },
  quantity: Number,
  unit: { type: String, default: 'kg' },
  status: { type: String, enum: ['planned','in-progress','completed','rejected'], default: 'planned' },
  productionDate: Date,
  completionDate: Date,
  operator: String,
  notes: String
}, { timestamps: true })
export default mongoose.model('Batch', schema)
