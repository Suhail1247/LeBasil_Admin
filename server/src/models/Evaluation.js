import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  type: { type: String, enum: ['blotter','skin','performance'], required: true },
  sample: String,
  product: String,
  evaluator: String,
  score: { type: Number, min: 0, max: 10 },
  durationHours: Number,
  observations: String,
  date: { type: Date, default: Date.now }
}, { timestamps: true })
export default mongoose.model('Evaluation', schema)
