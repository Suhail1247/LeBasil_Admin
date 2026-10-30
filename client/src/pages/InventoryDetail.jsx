import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  AddCircleOutline,
  ArrowBack,
} from '@mui/icons-material'
import api from '../api'

const getStockState = (
  quantity,
  reorderLevel
) => {
  const qty = Number(
    quantity || 0
  )

  const reorder = Number(
    reorderLevel || 0
  )

  if (qty <= 0) {
    return {
      label: 'Out of Stock',
      color: 'error',
    }
  }

  if (qty <= reorder) {
    return {
      label: 'Low Stock',
      color: 'warning',
    }
  }

  return {
    label: 'Available',
    color: 'success',
  }
}

const formatDate = (value) => {
  if (!value) return '—'

  return new Date(
    value
  ).toLocaleString()
}

export default function InventoryDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [item, setItem] =
    useState(null)

  const [history, setHistory] =
    useState([])

  const [error, setError] =
    useState('')

  const [stockOpen, setStockOpen] =
    useState(false)

  const [
    stockQuantity,
    setStockQuantity,
  ] = useState('')

  const [
    stockError,
    setStockError,
  ] = useState('')

  const [saving, setSaving] =
    useState(false)

  const load = async () => {
    try {
      setError('')

      const [
        itemResponse,
        historyResponse,
      ] = await Promise.all([
        api.get(
          `/inventory/${id}`
        ),
        api.get(
          `/inventory/${id}/stock-history`
        ),
      ])

      setItem(
        itemResponse.data
      )

      setHistory(
        historyResponse.data ||
          []
      )
    } catch (err) {
      setError(
        err.response?.data
          ?.message ||
          'Could not load inventory details'
      )
    }
  }

  useEffect(() => {
    load()
  }, [id])

  const addStock = async () => {
    const quantity = Number(
      stockQuantity
    )

    if (
      !Number.isFinite(
        quantity
      ) ||
      quantity <= 0
    ) {
      setStockError(
        'Enter a quantity greater than 0'
      )
      return
    }

    try {
      setSaving(true)
      setStockError('')

      await api.post(
        `/inventory/${id}/stock`,
        { quantity }
      )

      setStockOpen(false)
      setStockQuantity('')

      await load()
    } catch (err) {
      setStockError(
        err.response?.data
          ?.message ||
          'Could not add stock'
      )
    } finally {
      setSaving(false)
    }
  }

  if (error) {
    return (
      <Box>
        <Button
          startIcon={
            <ArrowBack />
          }
          onClick={() =>
            navigate(
              '/inventory'
            )
          }
        >
          Back to Inventory
        </Button>

        <Alert
          severity="error"
          sx={{ mt: 2 }}
        >
          {error}
        </Alert>
      </Box>
    )
  }

  if (!item) {
    return (
      <Typography>
        Loading inventory...
      </Typography>
    )
  }

  const stock =
    getStockState(
      item.quantity,
      item.reorderLevel
    )

  return (
    <Box>
      <Button
        startIcon={
          <ArrowBack />
        }
        onClick={() =>
          navigate(
            '/inventory'
          )
        }
        sx={{ mb: 2 }}
      >
        Back to Inventory
      </Button>

      <Stack
        direction={{
          xs: 'column',
          md: 'row',
        }}
        justifyContent="space-between"
        alignItems={{
          md: 'center',
        }}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4">
            {item.name}
          </Typography>

          <Typography color="text.secondary">
            {item.code ||
              'No code'}{' '}
            •{' '}
            {item.category ||
              '—'}
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={
            <AddCircleOutline />
          }
          onClick={() => {
            setStockError('')
            setStockQuantity('')
            setStockOpen(true)
          }}
        >
          Add Stock
        </Button>
      </Stack>

      {/* Stock Summary */}
      <Stack
        direction={{
          xs: 'column',
          md: 'row',
        }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Paper
          sx={{
            p: 2.5,
            flex: 1,
          }}
        >
          <Typography color="text.secondary">
            Current Stock
          </Typography>

          <Typography variant="h4">
            {Number(
              item.quantity || 0
            )}{' '}
            {item.unit || 'g'}
          </Typography>
        </Paper>

        <Paper
          sx={{
            p: 2.5,
            flex: 1,
          }}
        >
          <Typography color="text.secondary">
            Reorder Level
          </Typography>

          <Typography variant="h5">
            {Number(
              item.reorderLevel ||
                0
            )}{' '}
            {item.unit || 'g'}
          </Typography>
        </Paper>

        <Paper
          sx={{
            p: 2.5,
            flex: 1,
          }}
        >
          <Typography
            color="text.secondary"
            sx={{ mb: 1 }}
          >
            Status
          </Typography>

          <Chip
            label={stock.label}
            color={stock.color}
          />
        </Paper>
      </Stack>

      {/* Item Details */}
      <Paper
        sx={{
          p: 2.5,
          mb: 3,
        }}
      >
        <Typography
          variant="h6"
          sx={{ mb: 2 }}
        >
          Item Details
        </Typography>

        <Stack spacing={1}>
          <Typography>
            <b>Category:</b>{' '}
            {item.category ||
              '—'}
          </Typography>

          <Typography>
            <b>Code:</b>{' '}
            {item.code ||
              '—'}
          </Typography>

          <Typography>
            <b>Unit:</b>{' '}
            {item.unit ||
              'g'}
          </Typography>

          <Typography>
            <b>Description:</b>{' '}
            {item.description ||
              '—'}
          </Typography>
        </Stack>
      </Paper>

      {/* Stock History */}
      <Paper
        sx={{
          overflow: 'auto',
        }}
      >
        <Box
          sx={{
            p: 2.5,
            pb: 1,
          }}
        >
          <Typography variant="h6">
            Stock History
          </Typography>
        </Box>

        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>
                <b>Date</b>
              </TableCell>

              <TableCell>
                <b>Type</b>
              </TableCell>

              <TableCell align="right">
                <b>Change</b>
              </TableCell>

              <TableCell align="right">
                <b>Balance</b>
              </TableCell>

              <TableCell>
                <b>Note</b>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {history.map(
              (entry) => (
                <TableRow
                  key={
                    entry._id
                  }
                >
                  <TableCell>
                    {formatDate(
                      entry.createdAt
                    )}
                  </TableCell>

                  <TableCell>
                    {entry.type}
                  </TableCell>

                  <TableCell align="right">
                    {entry.quantity >
                    0
                      ? '+'
                      : ''}
                    {
                      entry.quantity
                    }{' '}
                    {item.unit ||
                      'g'}
                  </TableCell>

                  <TableCell align="right">
                    {
                      entry.balanceAfter
                    }{' '}
                    {item.unit ||
                      'g'}
                  </TableCell>

                  <TableCell>
                    {entry.note ||
                      '—'}
                  </TableCell>
                </TableRow>
              )
            )}

            {!history.length && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  align="center"
                  sx={{
                    py: 5,
                  }}
                >
                  No stock movements
                  recorded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* Add Stock Dialog */}
      <Dialog
        open={stockOpen}
        onClose={() =>
          !saving &&
          setStockOpen(false)
        }
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Add Stock —{' '}
          {item.name}
        </DialogTitle>

        <DialogContent>
          <Stack
            spacing={2}
            sx={{ mt: 1 }}
          >
            <Typography color="text.secondary">
              Current stock:{' '}
              {Number(
                item.quantity ||
                  0
              )}{' '}
              {item.unit ||
                'g'}
            </Typography>

            <TextField
              label={`Quantity to Add (${
                item.unit ||
                'g'
              })`}
              type="number"
              value={
                stockQuantity
              }
              onChange={(e) =>
                setStockQuantity(
                  e.target
                    .value
                )
              }
              fullWidth
              autoFocus
              inputProps={{
                min: 0,
                step: 'any',
              }}
            />

            {stockQuantity !==
              '' &&
              Number(
                stockQuantity
              ) > 0 && (
                <Alert severity="info">
                  New stock:{' '}
                  {Number(
                    item.quantity ||
                      0
                  ) +
                    Number(
                      stockQuantity
                    )}{' '}
                  {item.unit ||
                    'g'}
                </Alert>
              )}

            {stockError && (
              <Alert severity="error">
                {stockError}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() =>
              setStockOpen(
                false
              )
            }
            disabled={saving}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={addStock}
            disabled={saving}
          >
            {saving
              ? 'Adding...'
              : 'Add Stock'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}