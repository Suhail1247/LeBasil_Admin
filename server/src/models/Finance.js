import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  type: { type: String, enum: ['sale','purchase','expense'], required: true },
  date: { type: Date, default: Date.now },
  reference: String,
  party: String,
  category: String,
  amount: { type: Number, required: true },
  description: String,
  status: { type: String, default: 'recorded' }
}, { timestamps: true })
export default mongoose.model('Finance', schema)
