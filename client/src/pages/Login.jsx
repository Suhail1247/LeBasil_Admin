import { useEffect, useState } from 'react'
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
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({
    email: '',
    password: ''
  })

  const [loading, setLoading] = useState(false)

  const [toast, setToast] = useState({
    open: Boolean(location.state?.registrationSuccess),
    message: location.state?.registrationSuccess
      ? 'Account created successfully. Please sign in.'
      : '',
    severity: 'success'
  })

  // Prevent the registration success toast from appearing again on refresh.
  useEffect(() => {
    if (location.state?.registrationSuccess) {
      nav('/login', { replace: true, state: null })
    }
  }, [])

  const showToast = (message, severity = 'error') => {
    setToast({ open: true, message, severity })
  }

  const submit = async (e) => {
    e.preventDefault()

    if (loading) return

    const email = form.email.trim().toLowerCase()

    if (!email || !form.password) {
      showToast('Please enter your email and password.')
      return
    }

    try {
      setLoading(true)

      await login(email, form.password)

      nav('/dashboard', { replace: true })

    } catch (x) {
      const status = x.response?.status
      const message = x.response?.data?.message

      if (status === 401) {
        showToast('Incorrect email or password.')
      } else if (status === 403) {
        showToast(message || 'Your account does not have permission to sign in.')
      } else if (status === 400) {
        showToast(message || 'Please check your login details.')
      } else if (!x.response) {
        showToast('Unable to connect to the server. Please try again.')
      } else {
        showToast(message || 'Login failed. Please try again.')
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
          Malabar prive
        </Typography>

        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Sign in to your workspace
        </Typography>

        <Stack component="form" onSubmit={submit} spacing={2}>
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
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>

          <Button component={Link} to="/register" disabled={loading}>
            Create an account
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