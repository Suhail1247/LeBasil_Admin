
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
        setToast({
            open: true,
            message,
            severity
        })
    }

    const submit = async (e) => {
        e.preventDefault()

        if (loading) return

        setToast(prev => ({
            ...prev,
            open: false
        }))

        const name = form.name.trim()
        const email = form.email.trim().toLowerCase()
        const [showPassword, setShowPassword] = useState(false)
        if (!name || !email || !form.password) {
            showToast('Please complete all required fields.')
            return
        }

        if (form.password.length < 6) {
            showToast('Password must contain at least 6 characters.')
            return
        }

        setLoading(true)

        try {
            await register({
                name,
                email,
                password: form.password
            })

            nav('/login', {
                replace: true,
                state: {
                    successMessage:
                        'Account created successfully! Please sign in.'
                }
            })

        } catch (err) {
            const status = err.response?.status
            const message =
                err.response?.data?.message ||
                (err.response
                    ? 'Registration failed. Please check your details.'
                    : 'Unable to connect to the server. Please try again.')

            if (status === 409) {
                showToast(
                    'This email is already registered. Please sign in.'
                )
            } else {
                showToast(message)
            }

        } finally {
            setLoading(false)
        }
    }

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'grid',
                placeItems: 'center',
                p: 2,
                bgcolor: '#f7f4f1'
            }}
        >
            <Paper
                sx={{
                    p: 4,
                    width: '100%',
                    maxWidth: 430
                }}
            >
                <Typography variant="h4" fontWeight={900}>
                    Create Account
                </Typography>

                <Typography color="text.secondary" sx={{ mb: 3 }}>
                    Start your Perfumery OS workspace
                </Typography>

                <Stack
                    component="form"
                    onSubmit={submit}
                    spacing={2}
                >
                    <TextField
                        label="Full name"
                        required
                        disabled={loading}
                        value={form.name}
                        onChange={e =>
                            setForm({
                                ...form,
                                name: e.target.value
                            })
                        }
                    />

                    <TextField
                        label="Email"
                        type="email"
                        required
                        disabled={loading}
                        value={form.email}
                        onChange={e =>
                            setForm({
                                ...form,
                                email: e.target.value
                            })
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
                        {loading
                            ? 'Creating account...'
                            : 'Create Account'}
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

            <Snackbar
                open={toast.open}
                autoHideDuration={4000}
                onClose={() =>
                    setToast({
                        ...toast,
                        open: false
                    })
                }
                anchorOrigin={{
                    vertical: 'top',
                    horizontal: 'center'
                }}
            >
                <Alert
                    severity={toast.severity}
                    variant="filled"
                    onClose={() =>
                        setToast({
                            ...toast,
                            open: false
                        })
                    }
                >
                    {toast.message}
                </Alert>
            </Snackbar>
        </Box>
    )
}
