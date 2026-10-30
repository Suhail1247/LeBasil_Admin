import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { type: String, enum: ['SDS','IFRA','COA','Specifications'], required: true },
  reference: String,
  material: String,
  product: String,
  version: String,
  expiryDate: Date,
  fileUrl: String,
  notes: String
}, { timestamps: true })
export default mongoose.model('Document', schema)
