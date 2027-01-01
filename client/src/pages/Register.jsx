import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
  Snackbar
} from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export default function Register() {
  const { register } = useAuth()
  const nav = useNavigate()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: ''
  })

  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState({
    open: false,
    message: '',
    severity: 'error'
  })

  const showToast = (message, severity = 'error') => {
    setToast({ open: true, message, severity })
  }

  const submit = async (e) => {
    e.preventDefault()

    if (loading) return

    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()

    if (!name || !email || !form.password) {
      showToast('Please complete all required fields.')
      return
    }

    if (form.password.length < 6) {
      showToast('Password must contain at least 6 characters.')
      return
    }

    try {
      setLoading(true)

      await register({
        name,
        email,
        password: form.password
      })

      nav('/login', {
        replace: true,
        state: {
          registrationSuccess: true
        }
      })

    } catch (x) {
      const status = x.response?.status
      const message = x.response?.data?.message

      if (status === 409) {
        showToast('This email is already registered. Please sign in.')
      } else if (status === 400) {
        showToast(message || 'Please check your registration details.')
      } else if (!x.response) {
        showToast('Unable to connect to the server. Please try again.')
      } else {
        showToast(message || 'Registration failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box sx={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      p: 2,
      bgcolor: '#f7f4f1'
    }}>
      <Paper sx={{ p: 4, width: '100%', maxWidth: 430 }}>
        <Typography variant="h4" fontWeight={900}>
          Create Account
        </Typography>

        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Start your Perfumery OS workspace
        </Typography>

        <Stack component="form" onSubmit={submit} spacing={2}>
          <TextField
            label="Full name"
            required
            value={form.name}
            onChange={e =>
              setForm({ ...form, name: e.target.value })
            }
          />

          <TextField
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={e =>
              setForm({ ...form, email: e.target.value })
            }
          />

          <TextField
            label="Password"
            type="password"
            required
            inputProps={{ minLength: 6 }}
            value={form.password}
            onChange={e =>
              setForm({ ...form, password: e.target.value })
            }
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={loading}
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </Button>

          <Button component={Link} to="/login" disabled={loading}>
            Back to Sign In
          </Button>
        </Stack>
      </Paper>

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast({ ...toast, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast({ ...toast, open: false })}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}