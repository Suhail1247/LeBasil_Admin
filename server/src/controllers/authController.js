
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

function tokenFor(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured')
  }

  return jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role
  }
}

// REGISTER: Create account only. Do not issue JWT.
export async function register(req, res) {
  try {
    const name = req.body.name?.trim()
    const email = req.body.email?.trim().toLowerCase()
    const password = req.body.password

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required'
      })
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must contain at least 6 characters'
      })
    }

    const exists = await User.findOne({ email })

    if (exists) {
      return res.status(409).json({
        message: 'Email already registered. Please sign in.'
      })
    }

    const count = await User.countDocuments()

    const user = await User.create({
      name,
      email,
      password,
      role: count === 0 ? 'admin' : 'staff'
    })

    return res.status(201).json({
      message: 'Account created successfully. Please sign in.',
      user: publicUser(user)
    })

  } catch (e) {
    console.error('Registration error:', e)

    if (e.code === 11000) {
      return res.status(409).json({
        message: 'Email already registered. Please sign in.'
      })
    }

    if (e.name === 'ValidationError') {
      return res.status(400).json({
        message: Object.values(e.errors)
          .map(error => error.message)
          .join(', ')
      })
    }

    return res.status(500).json({
      message: 'Unable to create account. Please try again.'
    })
  }
}

// LOGIN: Verify credentials and issue JWT.
export async function login(req, res) {
  try {
    const email = req.body.email?.trim().toLowerCase()
    const password = req.body.password

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      })
    }

    const user = await User.findOne({ email })

    if (!user || !user.isActive || !(await user.comparePassword(password))) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    user.lastLoginAt = new Date()
    await user.save()

    return res.json({
      message: 'Login successful',
      token: tokenFor(user),
      user: publicUser(user)
    })

  } catch (e) {
    console.error('Login error:', e)

    return res.status(500).json({
      message: 'Unable to sign in. Please try again.'
    })
  }
}

// GET CURRENT AUTHENTICATED USER
export async function me(req, res) {
  return res.json(publicUser(req.user))
}
