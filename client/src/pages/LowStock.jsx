
import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { ArrowBack, Warning } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import api from '../api'

export default function LowStock() {
  const navigate = useNavigate()

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const response = await api.get('/inventory')
        const rows = Array.isArray(response.data)
          ? response.data
          : []

        const lowStockItems = rows.filter((item) => {
          const quantity = Number(item.quantity || 0)
          const reorderLevel = Number(item.reorderLevel || 0)

          return quantity <= reorderLevel
        })

        setItems(lowStockItems)
      } catch (e) {
        setError(
          e.response?.data?.message ||
          'Could not load low stock items'
        )
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  if (loading) {
    return <Typography>Loading low stock items...</Typography>
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>
  }

  return (
    <Box>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate('/dashboard')}
        sx={{ mb: 2 }}
      >
        Back to Dashboard
      </Button>

      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ mb: 1 }}
      >
        <Warning color="warning" />
        <Typography variant="h4" fontWeight={800}>
          Low Stock
        </Typography>
      </Stack>

      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Inventory items that have reached or fallen below their reorder level.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 2 }}
        >
          <Typography variant="h6" fontWeight={700}>
            Items Requiring Attention
          </Typography>

          <Chip
            label={`${items.length} items`}
            color={items.length ? 'warning' : 'success'}
          />
        </Stack>

        {items.length === 0 ? (
          <Alert severity="success">
            All inventory items are above their reorder levels.
          </Alert>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><b>Item</b></TableCell>
                <TableCell><b>Category</b></TableCell>
                <TableCell align="right"><b>Available</b></TableCell>
                <TableCell align="right"><b>Reorder Level</b></TableCell>
                <TableCell><b>Status</b></TableCell>
                <TableCell align="right"><b>Action</b></TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {items.map((item) => {
                const quantity = Number(item.quantity || 0)
                const reorderLevel = Number(item.reorderLevel || 0)
                const outOfStock = quantity <= 0

                return (
                  <TableRow key={item._id} hover>
                    <TableCell>
                      <Typography fontWeight={600}>
                        {item.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.code || ''}
                      </Typography>
                    </TableCell>

                    <TableCell>{item.category || '—'}</TableCell>

                    <TableCell align="right">
                      {quantity} {item.unit || ''}
                    </TableCell>

                    <TableCell align="right">
                      {reorderLevel} {item.unit || ''}
                    </TableCell>

                    <TableCell>
                      <Chip
                        size="small"
                        label={outOfStock ? 'Out of Stock' : 'Low Stock'}
                        color={outOfStock ? 'error' : 'warning'}
                      />
                    </TableCell>

                    <TableCell align="right">
                      <Button
                        size="small"
                        onClick={() => navigate(`/inventory/${item._id}`)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Box>
  )
}
