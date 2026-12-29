import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Add, ArrowBack, Delete, Edit, Science } from '@mui/icons-material'

import api from '../api'

// Calculation basis: 1 g = 1 formula g; 1 ml = 1 formula g.
// kg and L are 1000 formula grams. This is a formulation convention,
// not a physical density conversion. Original material units are preserved
// for stock deduction and transaction history.
const unitInfo = {
  g: { type: 'formula', factor: 1, base: 'g' },
  kg: { type: 'formula', factor: 1000, base: 'g' },
  ml: { type: 'formula', factor: 1, base: 'g' },
  L: { type: 'formula', factor: 1000, base: 'g' },
  pcs: { type: 'count', factor: 1, base: 'pcs' },
}

const outputUnits = ['g', 'ml', 'pcs']

const emptyIngredient = () => ({
  materialId: '',
  quantity: '',
  isDiluent: false,
  relativePercent: '',
  absolutePercent: '',
})

const formatNumber = (value, decimals = 3) => {
  const number = Number(value)
  return Number.isFinite(number)
    ? Number(number.toFixed(decimals)).toString()
    : '—'
}

const showErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback

const getMaterialId = (value) =>
  typeof value === 'object' && value !== null ? value._id : value

export default function AccordDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [accord, setAccord] = useState(null)
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editRows, setEditRows] = useState([emptyIngredient(), emptyIngredient()])
  const [outputQuantity, setOutputQuantity] = useState('')
  const [outputUnit, setOutputUnit] = useState('g')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [toast, setToast] = useState({
    open: false,
    severity: 'success',
    message: '',
  })

  const notify = (severity, message) =>
    setToast({ open: true, severity, message })

  const loadAccord = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get(`/accords/${id}`)
      setAccord(response.data)
    } catch (requestError) {
      setError(showErrorMessage(requestError, 'Could not load Accord details'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAccord()
    // id is the route parameter; reload when it changes.
  }, [id])

  const calculation = useMemo(() => {
    const rows = editRows.map((row) => {
      const material = materials.find((item) => item._id === row.materialId)
      const unit = unitInfo[material?.unit]
      const quantity = Number(row.quantity)
      const validQuantity = Number.isFinite(quantity) && quantity > 0

      return {
        ...row,
        material,
        unit,
        quantity,
        validQuantity,
        quantityInBaseUnit:
          material && unit && validQuantity ? quantity * unit.factor : 0,
      }
    })

    const completeRows = rows.filter(
      (row) => row.material && row.unit && row.validQuantity
    )
    const dimensions = new Set(completeRows.map((row) => row.unit.type))
    const mixed = dimensions.size > 1
    const totalAll = mixed
      ? null
      : completeRows.reduce((sum, row) => sum + row.quantityInBaseUnit, 0)
    const totalNonDiluent = mixed
      ? null
      : completeRows
          .filter((row) => !row.isDiluent)
          .reduce((sum, row) => sum + row.quantityInBaseUnit, 0)

    return {
      rows: rows.map((row) => {
        if (mixed || !row.validQuantity || !totalAll || !totalNonDiluent) {
          return { ...row, calculatedRelative: null, calculatedAbsolute: null }
        }
        return {
          ...row,
          calculatedRelative: (row.quantityInBaseUnit / totalNonDiluent) * 100,
          calculatedAbsolute: (row.quantityInBaseUnit / totalAll) * 100,
        }
      }),
      mixed,
      totalAll,
      totalNonDiluent,
      outputUnit: mixed ? '' : completeRows[0]?.unit?.base || '',
    }
  }, [editRows, materials])

  const openEditDialog = async () => {
    if (!accord) return

    try {
      const response = await api.get('/materials')
      const materialRows = Array.isArray(response.data) ? response.data : []
      setMaterials(materialRows)

      setEditName(accord.name || '')
      setEditRows(
        (accord.ingredients || []).map((ingredient) => ({
          materialId: getMaterialId(ingredient.material) || '',
          quantity: String(ingredient.quantity ?? ''),
          isDiluent: Boolean(ingredient.isDiluent),
          relativePercent: String(ingredient.relativePercent ?? ''),
          absolutePercent: String(ingredient.absolutePercent ?? ''),
        }))
      )
      setOutputQuantity(String(accord.currentStock ?? ''))
      setOutputUnit(accord.unit || 'g')
      setEditOpen(true)
    } catch (requestError) {
      notify('error', showErrorMessage(requestError, 'Could not load materials for editing'))
    }
  }

  const updateIngredient = (index, key, value) => {
    setEditRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      )
    )
  }

  const selectMaterial = (index, materialId) => {
    const material = materials.find((item) => item._id === materialId)
    const categoryName =
      typeof material?.category === 'string'
        ? material.category
        : material?.category?.name || ''

    setEditRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              materialId,
              isDiluent: /solvent|diluent/i.test(categoryName),
            }
          : row
      )
    )
  }

  const addIngredient = () => setEditRows((previous) => [...previous, emptyIngredient()])

  const removeIngredient = (index) =>
    setEditRows((previous) => previous.filter((_, rowIndex) => rowIndex !== index))

  const saveAccord = async () => {
    const name = editName.trim()
    if (!name) return notify('error', 'Enter an Accord name')
    if (editRows.length < 2) return notify('error', 'An Accord needs at least two ingredients')

    const ingredients = editRows.map((row) => ({
      materialId: row.materialId,
      quantity: Number(row.quantity),
      isDiluent: Boolean(row.isDiluent),
      relativePercent: row.relativePercent === '' ? NaN : Number(row.relativePercent),
      absolutePercent: row.absolutePercent === '' ? NaN : Number(row.absolutePercent),
    }))

    if (ingredients.some((row) =>
      !row.materialId || !Number.isFinite(row.quantity) || row.quantity <= 0
    )) {
      return notify('error', 'Select a material and enter a valid quantity for every ingredient')
    }

    const ids = ingredients.map((row) => row.materialId)
    if (new Set(ids).size !== ids.length) {
      return notify('error', 'Please select each material only once')
    }

    if (ingredients.some((row) => !materials.some((material) => material._id === row.materialId))) {
      return notify('error', 'One of the selected materials was not found')
    }

    if (ingredients.some((row) => !unitInfo[materials.find((m) => m._id === row.materialId)?.unit])) {
      return notify('error', 'One of the selected materials has an unsupported unit')
    }

    if (!ingredients.some((row) => !row.isDiluent)) {
      return notify('error', 'Mark at least one ingredient as a non-solvent/base material')
    }

    const payload = { name, ingredients }

    if (calculation.mixed) {
      if (ingredients.some((row) =>
        !Number.isFinite(row.relativePercent) || row.relativePercent < 0 ||
        !Number.isFinite(row.absolutePercent) || row.absolutePercent < 0 || row.absolutePercent > 100
      )) {
        return notify('error', 'Enter valid Relative % and Absolute % for every ingredient')
      }

      const relativeTotal = ingredients
        .filter((row) => !row.isDiluent)
        .reduce((sum, row) => sum + row.relativePercent, 0)
      const absoluteTotal = ingredients.reduce((sum, row) => sum + row.absolutePercent, 0)

      if (Math.abs(relativeTotal - 100) > 0.15) {
        return notify('error', `Relative % for base materials must total 100%. Current: ${relativeTotal.toFixed(2)}%`)
      }
      if (Math.abs(absoluteTotal - 100) > 0.15) {
        return notify('error', `Absolute % for all ingredients must total 100%. Current: ${absoluteTotal.toFixed(2)}%`)
      }

      const finalQuantity = Number(outputQuantity)
      if (!Number.isFinite(finalQuantity) || finalQuantity <= 0) {
        return notify('error', 'Enter the measured final Accord output quantity')
      }
      if (!outputUnits.includes(outputUnit)) {
        return notify('error', 'Choose a valid final output unit')
      }

      payload.outputQuantity = finalQuantity
      payload.outputUnit = outputUnit
    }

    try {
      setSaving(true)
      const response = await api.put(`/accords/${id}`, payload)
      setAccord(response.data)
      setEditOpen(false)
      notify('success', 'Accord updated successfully')
    } catch (requestError) {
      notify('error', showErrorMessage(requestError, 'Could not update Accord'))
    } finally {
      setSaving(false)
    }
  }

  const deleteAccord = async () => {
    const confirmed = window.confirm(
      'Delete this Accord? Its ingredient quantities will be returned to Materials only if the Accord stock has not been consumed or changed.'
    )
    if (!confirmed) return

    try {
      setDeleting(true)
      await api.delete(`/accords/${id}`)
      navigate('/accords', { replace: true })
    } catch (requestError) {
      notify('error', showErrorMessage(requestError, 'Could not delete Accord'))
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return <Typography color="text.secondary">Loading Accord details...</Typography>
  }

  if (error || !accord) {
    return (
      <Box>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/accords')} sx={{ mb: 2 }}>
          Back to Accords
        </Button>
        <Alert severity="error">{error || 'Accord not found'}</Alert>
      </Box>
    )
  }

  const ingredients = Array.isArray(accord.ingredients) ? accord.ingredients : []

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 3 }}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/accords')}>
          Back to Accords
        </Button>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Edit />} onClick={openEditDialog}>
            Edit Accord
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<Delete />}
            onClick={deleteAccord}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Accord'}
          </Button>
        </Stack>
      </Stack>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Science color="action" />
          <Box>
            <Typography variant="h4" fontWeight={800}>{accord.name}</Typography>
            <Typography color="text.secondary">
              Created {accord.createdAt ? new Date(accord.createdAt).toLocaleString() : '—'}
            </Typography>
          </Box>
        </Stack>
        <Chip
          color={accord.percentageMode === 'manual' ? 'warning' : 'success'}
          label={accord.percentageMode === 'manual' ? 'Manual percentages' : 'Automatically calculated percentages'}
        />
      </Stack>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Typography color="text.secondary" variant="body2">Current Stock</Typography>
          <Typography variant="h4" fontWeight={700}>
            {formatNumber(accord.currentStock)} {accord.unit || ''}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Typography color="text.secondary" variant="body2">Ingredients</Typography>
          <Typography variant="h4" fontWeight={700}>{ingredients.length}</Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Typography color="text.secondary" variant="body2">Measurement</Typography>
          <Typography variant="h6" fontWeight={700}>
            {accord.isMixedUnit ? 'Piece + formula units' : accord.unit === 'pcs' ? 'Piece count' : 'Formula gram-equivalent basis'}
          </Typography>
        </Paper>
      </Stack>

      <Paper variant="outlined" sx={{ overflow: 'auto' }}>
        <Box sx={{ p: 2 }}>
          <Typography variant="h6" fontWeight={700}>Accord Formula</Typography>
          <Typography variant="body2" color="text.secondary">
            Recipe quantities and stock deductions retain each material's original unit. For Accord calculations, 1 ml is counted as 1 g-equivalent (and 1 L as 1000 g-equivalents). Relative % excludes solvent/diluent materials from its base; Absolute % includes every ingredient. This is a formulation convention, not a physical density conversion.
          </Typography>
        </Box>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell><b>Material</b></TableCell>
              <TableCell><b>Quantity</b></TableCell>
              <TableCell><b>Relative %</b></TableCell>
              <TableCell><b>Absolute %</b></TableCell>
              <TableCell><b>Type</b></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ingredients.map((ingredient, index) => {
              const materialName = ingredient.material?.name || ingredient.materialName || `Ingredient ${index + 1}`
              return (
                <TableRow key={`${getMaterialId(ingredient.material) || materialName}-${index}`}>
                  <TableCell>{materialName}</TableCell>
                  <TableCell>{formatNumber(ingredient.quantity)} {ingredient.unit || ingredient.material?.unit || ''}</TableCell>
                  <TableCell>{formatNumber(ingredient.relativePercent, 2)}%</TableCell>
                  <TableCell>{formatNumber(ingredient.absolutePercent, 2)}%</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={ingredient.isDiluent ? 'info' : 'default'}
                      label={ingredient.isDiluent ? 'Solvent / diluent' : 'Base material'}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
            {ingredients.length === 0 && (
              <TableRow><TableCell colSpan={5} align="center">No ingredient details found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={editOpen} onClose={() => !saving && setEditOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle>Edit Accord</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField label="Accord Name" value={editName} onChange={(event) => setEditName(event.target.value)} fullWidth />

            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Formula ingredients</Typography>
              <Button startIcon={<Add />} onClick={addIngredient}>Add Material</Button>
            </Stack>

            {editRows.map((row, index) => {
              const selected = materials.find((item) => item._id === row.materialId)
              const calculated = calculation.rows[index]
              const disabledIds = editRows.filter((_, rowIndex) => rowIndex !== index).map((item) => item.materialId)
              const relative = calculation.mixed ? row.relativePercent : calculated?.calculatedRelative
              const absolute = calculation.mixed ? row.absolutePercent : calculated?.calculatedAbsolute

              return (
                <Paper key={`edit-ingredient-${index}`} variant="outlined" sx={{ p: 2 }}>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="center">
                    <TextField
                      select
                      label={`Material ${index + 1}`}
                      value={row.materialId}
                      onChange={(event) => selectMaterial(index, event.target.value)}
                      fullWidth
                      sx={{ flex: 2 }}
                    >
                      {materials.map((material) => (
                        <MenuItem key={material._id} value={material._id} disabled={disabledIds.includes(material._id)}>
                          {material.name} ({formatNumber(material.currentStock)} {material.unit})
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      type="number"
                      label={`Quantity (${selected?.unit || 'unit'})`}
                      value={row.quantity}
                      onChange={(event) => updateIngredient(index, 'quantity', event.target.value)}
                      fullWidth
                      inputProps={{ min: 0, step: 'any' }}
                      sx={{ flex: 1 }}
                    />
                    <TextField
                      type="number"
                      label="Relative %"
                      value={relative == null ? row.relativePercent : formatNumber(relative, 4)}
                      onChange={(event) => updateIngredient(index, 'relativePercent', event.target.value)}
                      disabled={!calculation.mixed}
                      fullWidth
                      inputProps={{ min: 0, max: 100, step: 'any' }}
                      sx={{ flex: 1 }}
                    />
                    <TextField
                      type="number"
                      label="Absolute %"
                      value={absolute == null ? row.absolutePercent : formatNumber(absolute, 4)}
                      onChange={(event) => updateIngredient(index, 'absolutePercent', event.target.value)}
                      disabled={!calculation.mixed}
                      fullWidth
                      inputProps={{ min: 0, max: 100, step: 'any' }}
                      sx={{ flex: 1 }}
                    />
                    <IconButton color="error" onClick={() => removeIngredient(index)} disabled={editRows.length <= 2} title="Remove ingredient">
                      <Delete />
                    </IconButton>
                  </Stack>
                  <FormControlLabel
                    sx={{ mt: 1 }}
                    control={<Checkbox checked={Boolean(row.isDiluent)} onChange={(event) => updateIngredient(index, 'isDiluent', event.target.checked)} />}
                    label="Solvent / diluent (excluded from Relative % base)"
                  />
                </Paper>
              )
            })}

            {calculation.mixed ? (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Measured final output (mixed units)</Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField type="number" label="Final output quantity" value={outputQuantity} onChange={(event) => setOutputQuantity(event.target.value)} fullWidth inputProps={{ min: 0, step: 'any' }} />
                  <TextField select label="Output unit" value={outputUnit} onChange={(event) => setOutputUnit(event.target.value)} sx={{ minWidth: 140 }}>
                    {outputUnits.map((unit) => <MenuItem key={unit} value={unit}>{unit}</MenuItem>)}
                  </TextField>
                </Stack>
                <Typography variant="caption" color="text.secondary">Enter the measured output. The app will not add grams and millilitres together.</Typography>
              </Paper>
            ) : (
              <Alert severity="info">
                Output quantity is calculated automatically: {formatNumber(calculation.totalAll)} {calculation.outputUnit || ''}.
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={saveAccord} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((current) => ({ ...current, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((current) => ({ ...current, open: false }))}
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
