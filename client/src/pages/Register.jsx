
import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography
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
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()

    if (loading) return

    setError('')
    setLoading(true)

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password
      })

      nav('/login', {
        replace: true,
        state: {
          successMessage: 'Account created successfully! Please sign in.'
        }
      })

    } catch (err) {
      const message =
        err.response?.data?.message ||
        (err.response
          ? 'Registration failed. Please check your details.'
          : 'Unable to connect to the server. Please try again.')

      setError(message)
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

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Stack component="form" onSubmit={submit} spacing={2}>
          <TextField
            label="Full name"
            required
            disabled={loading}
            value={form.name}
            onChange={e =>
              setForm({ ...form, name: e.target.value })
            }
          />

          <TextField
            label="Email"
            type="email"
            required
            disabled={loading}
            value={form.email}
            onChange={e =>
              setForm({ ...form, email: e.target.value })
            }
          />

          <TextField
            label="Password"
            type="password"
            required
            disabled={loading}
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

          <Button
            component={Link}
            to="/login"
            disabled={loading}
          >
            Back to Sign In
          </Button>
        </Stack>
      </Paper>
    </Box>
  )
}
