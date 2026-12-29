import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import { connectDB } from './config/db.js'
import auth from './routes/auth.js'
import accounts from './routes/accounts.js'
import dashboard from './routes/dashboard.js'
import { buildCrudRoutes } from './routes/crud.js'
import accordsRouter from './routes/accords.js'
import formulasRouter from './routes/formulas.js'
import materialStockRouter from './routes/materialStock.js'
const app = express()
app.use(cors({ origin: process.env.CLIENT_URL?.split(',') || true }))
app.use(express.json())
app.use(morgan('dev'))

app.get('/api/health', (_, res) => res.json({ ok: true, service: 'perfumery-os' }))
app.use('/api/auth', auth)
app.use('/api/dashboard', dashboard)
app.use('/api/accounts', accounts)
app.use('/api/materials', materialStockRouter)
app.use('/api/accords', accordsRouter)
app.use('/api/formulas', formulasRouter)
app.use('/api', buildCrudRoutes())

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ message: 'Server error' })
})

const port = process.env.PORT || 5000
connectDB().then(() => app.listen(port, () => console.log(`API running on ${port}`)))
