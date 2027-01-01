
import { useState } from 'react'
import { IconButton, InputAdornment } from '@mui/material'
import { Visibility, VisibilityOff } from '@mui/icons-material'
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
    const [showPassword, setShowPassword] = useState(false)
    const [form, setForm] = useState({ email: '', password: '' })
    const [loading, setLoading] = useState(false)
    const [toast, setToast] = useState({
        open: Boolean(location.state?.successMessage),
        message: location.state?.successMessage || '',
        severity: 'success'
    })

    const showToast = (message, severity = 'error') => {
        setToast({ open: true, message, severity })
    }

    const submit = async (e) => {
        e.preventDefault()

        if (loading) return

        setLoading(true)

        try {
            await login(form.email.trim(), form.password)

            showToast('Login successful. Opening your workspace...', 'success')

            setTimeout(() => {
                nav('/dashboard', { replace: true })
            }, 700)

        } catch (error) {
            const message =
                error.response?.data?.message ||
                (error.response
                    ? 'Unable to sign in. Please check your details.'
                    : 'Unable to connect to the server. Please try again.')

            showToast(message, 'error')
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
                        disabled={loading}
                        value={form.email}
                        onChange={e =>
                            setForm({ ...form, email: e.target.value })
                        }
                    />

                    <TextField
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        value={form.password}
                        onChange={(e) =>
                            setForm({ ...form, password: e.target.value })
                        }
                        fullWidth
                        required
                        disabled={loading}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        edge="end"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                    />

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </Button>

                    <Button
                        component={Link}
                        to="/register"
                        disabled={loading}
                    >
                        Create an account
                    </Button>
                </Stack>
            </Paper>

            <Snackbar
                open={toast.open}
                autoHideDuration={4000}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                onClose={() => setToast({ ...toast, open: false })}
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
