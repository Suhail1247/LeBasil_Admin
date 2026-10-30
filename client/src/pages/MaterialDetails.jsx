import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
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
import { ArrowBack, Add } from '@mui/icons-material'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api'

export default function MaterialDetails() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [material, setMaterial] = useState(null)
  const [stockHistory, setStockHistory] = useState([])

  const [error, setError] = useState('')
  const [stockError, setStockError] = useState('')

  const [stockDialog, setStockDialog] = useState(false)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockNote, setStockNote] = useState('')
  const [savingStock, setSavingStock] = useState(false)

  const loadMaterial = async () => {
    try {
      setError('')

      const response = await api.get(`/materials/${id}`)

      setMaterial(response.data)
    } catch (e) {
      setError(
        e.response?.data?.message ||
          'Could not load material'
      )
    }
  }

  const loadStockHistory = async () => {
    try {
      setStockError('')

      const response = await api.get(
        `/materials/${id}/stock-history`
      )

      setStockHistory(response.data)
    } catch (e) {
      setStockError(
        e.response?.data?.message ||
          'Could not load stock history'
      )
    }
  }

  useEffect(() => {
    loadMaterial()
    loadStockHistory()
  }, [id])

  const handleAddStock = async () => {
    const quantity = Number(stockQuantity)

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setStockError('Quantity must be greater than 0')
      return
    }

    try {
      setSavingStock(true)
      setStockError('')

      await api.post(
        `/materials/${id}/add-stock`,
        {
          quantity,
          note: stockNote,
        }
      )

      setStockQuantity('')
      setStockNote('')
      setStockDialog(false)

      await Promise.all([
        loadMaterial(),
        loadStockHistory(),
      ])
    } catch (e) {
      setStockError(
        e.response?.data?.message ||
          'Could not add stock'
      )
    } finally {
      setSavingStock(false)
    }
  }

  if (error) {
    return (
      <Alert severity="error">
        {error}
      </Alert>
    )
  }

  if (!material) {
    return <Typography>Loading...</Typography>
  }

  const currentStock = Number(
    material.currentStock || 0
  )

  const reorderLevel = Number(
    material.reorderLevel || 0
  )

  let stockStatus = 'Available'
  let stockStatusColor = 'success'

  if (currentStock <= 0) {
    stockStatus = 'Out of Stock'
    stockStatusColor = 'error'
  } else if (currentStock <= reorderLevel) {
    stockStatus = 'Low Stock'
    stockStatusColor = 'warning'
  }

  const details = [
    ['CAS No', material.casNumber],
    ['Supplier', material.supplier],
    ['Unit', material.unit],
    ['Reorder Level', material.reorderLevel],
    ['Cost / Gram', material.costPerGram],
    ['IFRA Limit (%)', material.ifraLimit],
    [
      'Date',
      material.date
        ? new Date(material.date).toLocaleDateString()
        : '',
    ],
    ['Fragrance Note', material.fragranceNote],
    ['Odor Impact', material.odorImpact],
    ['Odor Substantivity', material.odorSubstantivity],
    ['Recommended Dilution', material.recommendedDilution],
    ['Soluble In', material.solubleIn],
    ['Molecular Weight', material.molecularWeight],
  ]

  return (
    <Box>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ sm: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate('/materials')}
        >
          Back
        </Button>

        <Typography variant="h4">
          {material.name}
        </Typography>

        {material.category && (
          <Chip
            label={material.category.name}
            sx={{
              backgroundColor:
                material.category.color,
              color: '#ffffff',
              fontWeight: 600,
            }}
          />
        )}
      </Stack>

      {/* Stock Summary */}
      <Grid
        container
        spacing={3}
        sx={{ mb: 3 }}
      >
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography
              variant="body2"
              sx={{ opacity: 0.7 }}
            >
              Current Stock
            </Typography>

            <Typography
              variant="h3"
              sx={{ mt: 1 }}
            >
              {currentStock} {material.unit}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography
              variant="body2"
              sx={{ opacity: 0.7 }}
            >
              Reorder Level
            </Typography>

            <Typography
              variant="h4"
              sx={{ mt: 1 }}
            >
              {reorderLevel} {material.unit}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography
              variant="body2"
              sx={{ opacity: 0.7 }}
            >
              Stock Status
            </Typography>

            <Box sx={{ mt: 1 }}>
              <Chip
                label={stockStatus}
                color={stockStatusColor}
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Add Stock */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Stack
          direction={{
            xs: 'column',
            sm: 'row',
          }}
          justifyContent="space-between"
          alignItems={{
            sm: 'center',
          }}
          spacing={2}
        >
          <Box>
            <Typography variant="h6">
              Stock Management
            </Typography>

            <Typography
              variant="body2"
              sx={{ opacity: 0.7 }}
            >
              Add incoming material stock and keep
              a complete stock history.
            </Typography>
          </Box>

          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => {
              setStockError('')
              setStockQuantity('')
              setStockNote('')
              setStockDialog(true)
            }}
          >
            Add Stock
          </Button>
        </Stack>
      </Paper>

      {/* Material Details */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography
          variant="h6"
          sx={{ mb: 3 }}
        >
          Material Details
        </Typography>

        <Grid container spacing={3}>
          {details.map(([label, value]) => (
            <Grid
              item
              xs={12}
              sm={6}
              md={4}
              key={label}
            >
              <Typography
                variant="body2"
                sx={{
                  opacity: 0.7,
                  mb: 0.5,
                }}
              >
                {label}
              </Typography>

              <Typography>
                {value === undefined ||
                value === null ||
                value === ''
                  ? '—'
                  : String(value)}
              </Typography>
            </Grid>
          ))}
        </Grid>

        <Box sx={{ mt: 4 }}>
          <Typography
            variant="h6"
            sx={{ mb: 1 }}
          >
            Description
          </Typography>

          <Typography>
            {material.description || '—'}
          </Typography>
        </Box>
      </Paper>

      {/* Stock History */}
      <Paper sx={{ p: 3 }}>
        <Typography
          variant="h6"
          sx={{ mb: 2 }}
        >
          Stock History
        </Typography>

        {stockError && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
          >
            {stockError}
          </Alert>
        )}

        {stockHistory.length === 0 ? (
          <Typography sx={{ opacity: 0.7 }}>
            No stock transactions yet.
          </Typography>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Quantity</TableCell>
                <TableCell>Balance After</TableCell>
                <TableCell>Note</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {stockHistory.map((transaction) => (
                <TableRow key={transaction._id}>
                  <TableCell>
                    {new Date(
                      transaction.createdAt
                    ).toLocaleString()}
                  </TableCell>

                  <TableCell>
                    {transaction.type}
                  </TableCell>

                  <TableCell>
                    +{transaction.quantity}{' '}
                    {material.unit}
                  </TableCell>

                  <TableCell>
                    {transaction.balanceAfter}{' '}
                    {material.unit}
                  </TableCell>

                  <TableCell>
                    {transaction.note || '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      {/* Add Stock Dialog */}
      <Dialog
        open={stockDialog}
        onClose={() => {
          if (!savingStock) {
            setStockDialog(false)
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Add Stock
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label={`Quantity (${material.unit})`}
              type="number"
              value={stockQuantity}
              onChange={(e) =>
                setStockQuantity(e.target.value)
              }
              fullWidth
              inputProps={{
                min: 0,
                step: 'any',
              }}
            />

            <TextField
              label="Note"
              value={stockNote}
              onChange={(e) =>
                setStockNote(e.target.value)
              }
              multiline
              minRows={3}
              fullWidth
            />

            {stockError && (
              <Alert severity="error">
                {stockError}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setStockDialog(false)}
            disabled={savingStock}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleAddStock}
            disabled={savingStock}
          >
            {savingStock
              ? 'Saving...'
              : 'Add Stock'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}