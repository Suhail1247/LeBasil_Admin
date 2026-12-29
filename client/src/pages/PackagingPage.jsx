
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
  IconButton,
  MenuItem,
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
  Add,
  AddCircleOutline,
  Delete,
  Edit,
  Visibility,
} from '@mui/icons-material'

import api from '../api'

const packagingTypes = [
  'Bottle',
  'Sprayer / Pump',
  'Cap',
  'Label',
  'Perfume Box',
  'Outer Carton',
  'Other',
]

const packagingUnits = [
  'pcs',
  'box',
  'carton',
  'roll',
  'set',
  'bundle',
  'sheet',
  'pair',
  'dozen',
  'm',
  'cm',
]

const wholeNumberUnits = [
  'pcs',
  'box',
  'carton',
  'roll',
  'set',
  'bundle',
  'sheet',
  'pair',
  'dozen',
]

const emptyForm = {
  name: '',
  code: '',
  type: 'Bottle',
  supplier: '',
  unit: 'pcs',
  quantity: '',
  reorderLevel: 0,
  costPerUnit: 0,
  capacity: '',
  material: '',
  dimensions: '',
  color: '',
  neckSize: '',
  description: '',
  notes: '',
}

const getStatus = (quantity, reorderLevel) => {
  const qty = Number(quantity || 0)
  const reorder = Number(reorderLevel || 0)

  if (qty <= 0) return 'Out of Stock'
  if (qty <= reorder) return 'Low Stock'

  return 'Available'
}

const getStatusColor = (status) => {
  if (status === 'Available') return 'success'
  if (status === 'Low Stock') return 'warning'
  if (status === 'Out of Stock') return 'error'

  return 'default'
}

const validateQuantity = (quantity, unit) => {
  const value = Number(quantity)

  if (!Number.isFinite(value) || value < 0) {
    return 'Enter a valid quantity.'
  }

  if (
    wholeNumberUnits.includes(unit) &&
    !Number.isInteger(value)
  ) {
    return `${unit} quantity must be a whole number.`
  }

  return ''
}

export default function PackagingPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')

  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)

  const [stockOpen, setStockOpen] = useState(false)
  const [stockItem, setStockItem] = useState(null)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockError, setStockError] = useState('')
  const [savingStock, setSavingStock] = useState(false)

  /*
   * Load packaging items.
   * These are the same Entity records used by Inventory.
   */
  const load = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/packaging')

      setRows(response.data || [])
    } catch (e) {
      setError(
        e.response?.data?.message ||
          'Could not load packaging items'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  /*
   * Add packaging.
   */
  const openAdd = () => {
    setEditing(null)
    setForm({ ...emptyForm })
    setFormError('')
    setError('')
    setOpen(true)
  }

  /*
   * Edit packaging.
   */
  const openEdit = (row) => {
    setEditing(row)

    setForm({
      ...emptyForm,
      ...row,
      quantity: row.quantity ?? 0,
      unit: row.unit || 'pcs',
      costPerUnit: row.costPerUnit ?? 0,
    })

    setFormError('')
    setOpen(true)
  }

  /*
   * Handle form changes.
   */
  const handleChange = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }))
  }

  /*
   * Save packaging item.
   */
  const save = async () => {
    try {
      setFormError('')

      if (!form.name.trim()) {
        setFormError('Packaging name is required.')
        return
      }

      const quantityError = validateQuantity(
        editing ? editing.quantity : form.quantity,
        form.unit
      )

      if (quantityError) {
        setFormError(quantityError)
        return
      }

      const reorderLevel = Number(
        form.reorderLevel || 0
      )

      const costPerUnit = Number(
        form.costPerUnit || 0
      )

      if (
        !Number.isFinite(reorderLevel) ||
        reorderLevel < 0
      ) {
        setFormError('Enter a valid reorder level.')
        return
      }

      if (
        wholeNumberUnits.includes(form.unit) &&
        !Number.isInteger(reorderLevel)
      ) {
        setFormError(
          `${form.unit} reorder level must be a whole number.`
        )
        return
      }

      if (
        !Number.isFinite(costPerUnit) ||
        costPerUnit < 0
      ) {
        setFormError('Enter a valid cost per unit.')
        return
      }

      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        type: form.type,
        supplier: form.supplier,
        unit: form.unit,
        reorderLevel,
        costPerUnit,
        capacity: form.capacity,
        material: form.material,
        dimensions: form.dimensions,
        color: form.color,
        neckSize: form.neckSize,
        description: form.description,
        notes: form.notes,
      }

      if (editing) {
        // Existing stock is managed by Inventory.
        await api.put(
          `/packaging/${editing._id}`,
          payload
        )
      } else {
        payload.quantity = Number(
          form.quantity || 0
        )

        await api.post('/packaging', payload)
      }

      setOpen(false)
      setEditing(null)
      setForm({ ...emptyForm })

      await load()
    } catch (e) {
      setFormError(
        e.response?.data?.message ||
          'Could not save packaging item.'
      )
    }
  }

  /*
   * Open stock dialog.
   */
  const openStockDialog = (row) => {
    setStockItem(row)
    setStockQuantity('')
    setStockError('')
    setStockOpen(true)
  }

  /*
   * Add stock through Inventory API.
   */
  const addStock = async () => {
    const quantityError = validateQuantity(
      stockQuantity,
      stockItem?.unit || 'pcs'
    )

    if (
      quantityError ||
      !stockQuantity ||
      Number(stockQuantity) <= 0
    ) {
      setStockError(
        quantityError ||
          'Enter a quantity greater than 0.'
      )
      return
    }

    try {
      setSavingStock(true)
      setStockError('')

      await api.post(
        `/inventory/${stockItem._id}/stock`,
        {
          quantity: Number(stockQuantity),
        }
      )

      setStockOpen(false)
      setStockItem(null)
      setStockQuantity('')

      await load()
    } catch (e) {
      setStockError(
        e.response?.data?.message ||
          'Could not add packaging stock.'
      )
    } finally {
      setSavingStock(false)
    }
  }

  /*
   * Delete packaging item.
   */
  const remove = async (row) => {
    if (
      !window.confirm(
        `Delete ${row.name} and its stock history?`
      )
    ) {
      return
    }

    try {
      await api.delete(`/packaging/${row._id}`)
      await load()
    } catch (e) {
      setError(
        e.response?.data?.message ||
          'Could not delete packaging item.'
      )
    }
  }

  /*
   * View details.
   */
  const openDetails = (row) => {
    setSelectedItem(row)
    setDetailsOpen(true)
  }

  const detailRows = selectedItem
    ? [
        ['Code', selectedItem.code],
        ['Type', selectedItem.type],
        ['Supplier', selectedItem.supplier],
        ['Unit', selectedItem.unit],
        ['Current Stock', `${selectedItem.quantity || 0} ${selectedItem.unit || ''}`],
        ['Reorder Level', `${selectedItem.reorderLevel || 0} ${selectedItem.unit || ''}`],
        ['Cost / Unit', selectedItem.costPerUnit],
        ['Capacity', selectedItem.capacity],
        ['Packaging Material', selectedItem.material],
        ['Dimensions', selectedItem.dimensions],
        ['Color', selectedItem.color],
        ['Neck Size', selectedItem.neckSize],
        ['Description', selectedItem.description],
        ['Notes', selectedItem.notes],
      ]
    : []

  return (
    <Box>
      {/* Page Header */}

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
        sx={{
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="h4">
            Packaging
          </Typography>

          <Typography color="text.secondary">
            {rows.length} packaging items
          </Typography>
        </Box>

        <Button
          startIcon={<Add />}
          variant="contained"
          onClick={openAdd}
        >
          Add Packaging
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Packaging Table */}

      <Paper sx={{ overflow: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell>Unit</TableCell>
              <TableCell>Current Stock</TableCell>
              <TableCell>Reorder Level</TableCell>
              <TableCell>Cost / Unit</TableCell>
              <TableCell align="right">
                Actions
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.map((row) => {
              const status = getStatus(
                row.quantity,
                row.reorderLevel
              )

              return (
                <TableRow
                  key={row._id}
                  hover
                >
                  <TableCell
                    sx={{
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    onClick={() => openDetails(row)}
                  >
                    {row.name}
                  </TableCell>

                  <TableCell>
                    {row.code || '—'}
                  </TableCell>

                  <TableCell>
                    {row.type || 'Other'}
                  </TableCell>

                  <TableCell>
                    {row.supplier || '—'}
                  </TableCell>

                  <TableCell>
                    {row.unit || 'pcs'}
                  </TableCell>

                  <TableCell>
                    <Stack spacing={0.5}>
                      <Typography>
                        {row.quantity || 0}{' '}
                        {row.unit || 'pcs'}
                      </Typography>

                      <Chip
                        size="small"
                        label={status}
                        color={getStatusColor(status)}
                        sx={{
                          width: 'fit-content',
                        }}
                      />
                    </Stack>
                  </TableCell>

                  <TableCell>
                    {row.reorderLevel || 0}{' '}
                    {row.unit || 'pcs'}
                  </TableCell>

                  <TableCell>
                    {row.costPerUnit || 0}
                  </TableCell>

                  <TableCell align="right">
                    <IconButton
                      title="View details"
                      onClick={() => openDetails(row)}
                    >
                      <Visibility />
                    </IconButton>

                    <IconButton
                      title="Add stock"
                      onClick={() =>
                        openStockDialog(row)
                      }
                    >
                      <AddCircleOutline />
                    </IconButton>

                    <IconButton
                      title="Edit"
                      onClick={() => openEdit(row)}
                    >
                      <Edit />
                    </IconButton>

                    <IconButton
                      title="Delete"
                      color="error"
                      onClick={() => remove(row)}
                    >
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              )
            })}

            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={9}
                  align="center"
                >
                  <Box sx={{ py: 6 }}>
                    No packaging items yet.
                    Add your first packaging item.
                  </Box>
                </TableCell>
              </TableRow>
            )}

            {loading && (
              <TableRow>
                <TableCell
                  colSpan={9}
                  align="center"
                >
                  Loading packaging...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* Add / Edit Dialog */}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          {editing ? 'Edit Packaging' : 'Add Packaging'}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Packaging Name"
              value={form.name}
              onChange={(e) =>
                handleChange('name', e.target.value)
              }
              fullWidth
              required
            />

            <TextField
              label="Code"
              value={form.code}
              onChange={(e) =>
                handleChange('code', e.target.value)
              }
              fullWidth
            />

            <TextField
              select
              label="Packaging Type"
              value={form.type}
              onChange={(e) =>
                handleChange('type', e.target.value)
              }
              fullWidth
            >
              {packagingTypes.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Supplier"
              value={form.supplier}
              onChange={(e) =>
                handleChange('supplier', e.target.value)
              }
              fullWidth
            />

            <TextField
              select
              label="Unit"
              value={form.unit || 'pcs'}
              onChange={(e) =>
                handleChange('unit', e.target.value)
              }
              fullWidth
              disabled={
                Boolean(editing) &&
                Number(editing.quantity || 0) > 0
              }
              helperText={
                editing &&
                Number(editing.quantity || 0) > 0
                  ? 'Use up the existing stock before changing its unit.'
                  : 'Choose the unit used to count this packaging item.'
              }
            >
              {packagingUnits.map((unit) => (
                <MenuItem key={unit} value={unit}>
                  {unit}
                </MenuItem>
              ))}
            </TextField>

            {!editing && (
              <TextField
                label={`Opening Stock (${form.unit || 'pcs'})`}
                type="number"
                value={form.quantity}
                onChange={(e) =>
                  handleChange('quantity', e.target.value)
                }
                fullWidth
                inputProps={{
                  min: 0,
                  step: wholeNumberUnits.includes(form.unit)
                    ? 1
                    : 'any',
                }}
              />
            )}

            {editing && (
              <Alert severity="info">
                Current stock is managed in Inventory.
                Editing this item will not change its
                existing stock quantity.
              </Alert>
            )}

            <TextField
              label={`Reorder Level (${form.unit || 'pcs'})`}
              type="number"
              value={form.reorderLevel}
              onChange={(e) =>
                handleChange('reorderLevel', e.target.value)
              }
              fullWidth
              inputProps={{
                min: 0,
                step: wholeNumberUnits.includes(form.unit)
                  ? 1
                  : 'any',
              }}
            />

            <TextField
              label={`Cost / ${form.unit || 'pcs'}`}
              type="number"
              value={form.costPerUnit}
              onChange={(e) =>
                handleChange('costPerUnit', e.target.value)
              }
              fullWidth
              inputProps={{
                min: 0,
                step: 'any',
              }}
            />

            <TextField
              label="Capacity (e.g. 50ml)"
              value={form.capacity}
              onChange={(e) =>
                handleChange('capacity', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Packaging Material"
              placeholder="Glass / Plastic / Metal / Paper"
              value={form.material}
              onChange={(e) =>
                handleChange('material', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Dimensions"
              value={form.dimensions}
              onChange={(e) =>
                handleChange('dimensions', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Color"
              value={form.color}
              onChange={(e) =>
                handleChange('color', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Neck Size"
              value={form.neckSize}
              onChange={(e) =>
                handleChange('neckSize', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Description"
              value={form.description}
              onChange={(e) =>
                handleChange('description', e.target.value)
              }
              fullWidth
              multiline
              minRows={2}
            />

            <TextField
              label="Notes"
              value={form.notes}
              onChange={(e) =>
                handleChange('notes', e.target.value)
              }
              fullWidth
              multiline
              minRows={2}
            />

            {formError && (
              <Alert severity="error">
                {formError}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpen(false)}>
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={save}
            disabled={!form.name.trim()}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Details Dialog */}

      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {selectedItem?.name || 'Packaging Details'}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {detailRows.map(([label, value]) => (
              <Box key={label}>
                <Typography
                  variant="body2"
                  color="text.secondary"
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
              </Box>
            ))}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setDetailsOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Stock Dialog */}

      <Dialog
        open={stockOpen}
        onClose={() =>
          !savingStock && setStockOpen(false)
        }
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Add Packaging Stock
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="h6">
              {stockItem?.name}
            </Typography>

            <Typography color="text.secondary">
              Current Stock: {stockItem?.quantity || 0}{' '}
              {stockItem?.unit || 'pcs'}
            </Typography>

            <TextField
              label={`Quantity to Add (${stockItem?.unit || 'pcs'})`}
              type="number"
              value={stockQuantity}
              onChange={(e) =>
                setStockQuantity(e.target.value)
              }
              fullWidth
              autoFocus
              inputProps={{
                min: 0,
                step: wholeNumberUnits.includes(
                  stockItem?.unit || 'pcs'
                )
                  ? 1
                  : 'any',
              }}
            />

            {stockQuantity !== '' &&
              Number(stockQuantity) > 0 && (
                <Alert severity="info">
                  New Stock:{' '}
                  {Number(stockItem?.quantity || 0) +
                    Number(stockQuantity)}{' '}
                  {stockItem?.unit || 'pcs'}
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
            onClick={() => setStockOpen(false)}
            disabled={savingStock}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={addStock}
            disabled={savingStock}
          >
            {savingStock ? 'Adding...' : 'Add Stock'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
