import { Router } from 'express'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { protect, roles } from '../middleware/auth.js'

const router = Router()
router.use(protect)

router.get('/', roles('admin','manager'), async (req,res) => {
  res.json(await User.find().select('-password').sort({createdAt:-1}))
})

router.put('/:id', roles('admin'), async (req,res) => {
  try {
    const payload = { name: req.body.name, role: req.body.role, isActive: req.body.isActive }
    if (req.body.password) payload.password = await bcrypt.hash(req.body.password, 12)
    const user = await User.findByIdAndUpdate(req.params.id, payload, { new:true, runValidators:true }).select('-password')
    res.json(user)
  } catch(e) { res.status(400).json({message:e.message}) }
})

router.delete('/:id', roles('admin'), async (req,res) => {
  if (String(req.user._id) === req.params.id) return res.status(400).json({message:'You cannot delete yourself'})
  await User.findByIdAndDelete(req.params.id)
  res.json({message:'Account deleted'})
})

export default router
