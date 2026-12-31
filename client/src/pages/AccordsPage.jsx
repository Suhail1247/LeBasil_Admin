
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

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
  Divider,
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

import { Add, Delete, Science, Search, Clear } from '@mui/icons-material'
import api from '../api'

// Accord calculation convention:
// g and ml are both counted as 1 formula gram per entered unit.
// kg and L are counted as 1000 formula grams per entered unit.
// This is a formulation calculation convention, NOT a physical density conversion.
// Ingredient stock is always deducted in its original material unit.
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

const getUnitInfo = (unit) => unitInfo[unit] || null

const formatQuantity = (value) =>
  Number.isFinite(Number(value))
    ? Number(Number(value).toFixed(3)).toString()
    : '0'

const formatPercent = (value) =>
  Number.isFinite(Number(value))
    ? Number(Number(value).toFixed(2)).toString()
    : ''

const isDiluentCategory = (material) => {
  const category = material?.category
  const categoryName =
    typeof category === 'string'
      ? category
      : category?.name || material?.categoryName || ''

  return /solvent|diluent/i.test(categoryName)
}

const showErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback

export default function AccordsPage() {
  const navigate = useNavigate()

  const [accords, setAccords] = useState([])
  const [materials, setMaterials] = useState([])
  const [searchQuery, setSearchQuery] = useState('')

  const [open, setOpen] = useState(false)
  const [accordName, setAccordName] = useState('')
  const [ingredientRows, setIngredientRows] = useState([
    emptyIngredient(),
    emptyIngredient(),
  ])
  const [outputQuantity, setOutputQuantity] = useState('')
  const [outputUnit, setOutputUnit] = useState('ml')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [toast, setToast] = useState({
    open: false,
    severity: 'success',
    message: '',
  })

  const notify = (severity, message) => {
    setToast({ open: true, severity, message })
  }

  const loadData = async () => {
    setLoading(true)

    try {
      const [accordResponse, materialResponse] = await Promise.all([
        api.get('/accords'),
        api.get('/materials'),
      ])

      setAccords(
        Array.isArray(accordResponse.data) ? accordResponse.data : []
      )

      setMaterials(
        Array.isArray(materialResponse.data) ? materialResponse.data : []
      )
    } catch (error) {
      notify(
        'error',
        showErrorMessage(error, 'Could not load Accords or Materials')
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const availableMaterials = materials.filter(
    (material) => Number(material.currentStock || 0) > 0
  )

  const calculation = useMemo(() => {
    const rows = ingredientRows.map((row) => {
      const material = materials.find(
        (item) => item._id === row.materialId
      )

      const unit = getUnitInfo(material?.unit)
      const quantity = Number(row.quantity)
      const validQuantity =
        Number.isFinite(quantity) && quantity > 0

      return {
        ...row,
        material,
        unit,
        quantity,
        validQuantity,
        quantityInBaseUnit:
          material && unit && validQuantity
            ? quantity * unit.factor
            : 0,
      }
    })

    const completeRows = rows.filter(
      (row) => row.material && row.unit && row.validQuantity
    )

    // Weight and volume share the Accord's formula-gram calculation basis.
    // Only count units (pcs) mixed with formula units remain dimensionally mixed.
    const dimensions = new Set(
      completeRows.map((row) => row.unit.type)
    )

    const mixed = dimensions.size > 1

    const totalAll = mixed
      ? null
      : completeRows.reduce(
          (sum, row) => sum + row.quantityInBaseUnit,
          0
        )

    const totalNonDiluent = mixed
      ? null
      : completeRows
          .filter((row) => !row.isDiluent)
          .reduce(
            (sum, row) => sum + row.quantityInBaseUnit,
            0
          )

    const rowsWithPercentages = rows.map((row) => {
      if (
        mixed ||
        !row.material ||
        !row.validQuantity ||
        !totalAll ||
        !totalNonDiluent
      ) {
        return {
          ...row,
          calculatedRelative: null,
          calculatedAbsolute: null,
        }
      }

      return {
        ...row,
        calculatedRelative:
          (row.quantityInBaseUnit / totalNonDiluent) * 100,
        calculatedAbsolute:
          (row.quantityInBaseUnit / totalAll) * 100,
      }
    })

    return {
      rows: rowsWithPercentages,
      mixed,
      totalAll,
      totalNonDiluent,
      unit: mixed ? '' : completeRows[0]?.unit?.base || '',
      completeCount: completeRows.length,
    }
  }, [ingredientRows, materials])

  const openAddDialog = () => {
    setAccordName('')
    setIngredientRows([
      emptyIngredient(),
      emptyIngredient(),
    ])
    setOutputQuantity('')
    setOutputUnit('ml')
    setOpen(true)
  }

  const updateIngredient = (index, key, value) => {
    setIngredientRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, [key]: value }
          : row
      )
    )
  }

  const selectMaterial = (index, materialId) => {
    const selected = materials.find(
      (item) => item._id === materialId
    )

    setIngredientRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              materialId,
              isDiluent: selected
                ? isDiluentCategory(selected)
                : false,
            }
          : row
      )
    )
  }

  const addIngredientRow = () => {
    setIngredientRows((previous) => [
      ...previous,
      emptyIngredient(),
    ])
  }

  const removeIngredientRow = (index) => {
    setIngredientRows((previous) =>
      previous.filter((_, i) => i !== index)
    )
  }

  const submitAccord = async () => {
    const name = accordName.trim()

    if (!name) {
      notify('error', 'Enter an Accord name')
      return
    }

    if (ingredientRows.length < 2) {
      notify('error', 'An Accord requires at least two materials')
      return
    }

    const ingredients = ingredientRows.map((row) => ({
      materialId: row.materialId,
      quantity: Number(row.quantity),
      isDiluent: Boolean(row.isDiluent),
      relativePercent:
        row.relativePercent === ''
          ? NaN
          : Number(row.relativePercent),
      absolutePercent:
        row.absolutePercent === ''
          ? NaN
          : Number(row.absolutePercent),
    }))

    if (
      ingredients.some(
        (item) =>
          !item.materialId ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0
      )
    ) {
      notify(
        'error',
        'Select a material and enter a valid quantity for every ingredient'
      )
      return
    }

    const materialIds = ingredients.map(
      (item) => item.materialId
    )

    if (new Set(materialIds).size !== materialIds.length) {
      notify('error', 'Please select each material only once')
      return
    }

    for (const ingredient of ingredients) {
      const material = materials.find(
        (item) => item._id === ingredient.materialId
      )

      if (!material) {
        notify('error', 'One of the selected materials was not found')
        return
      }

      if (
        ingredient.quantity >
        Number(material.currentStock || 0)
      ) {
        notify(
          'error',
          `Insufficient stock for ${material.name}. Available: ${material.currentStock} ${material.unit}`
        )
        return
      }

      if (!getUnitInfo(material.unit)) {
        notify(
          'error',
          `Unsupported unit for ${material.name}: ${material.unit}`
        )
        return
      }
    }

    const mixed = calculation.mixed

    const nonDiluentRows = ingredients.filter(
      (item) => !item.isDiluent
    )

    if (!nonDiluentRows.length) {
      notify(
        'error',
        'Mark at least one ingredient as a non-solvent/base material'
      )
      return
    }

    const payloadIngredients = ingredients.map((item) => ({
      materialId: item.materialId,
      quantity: item.quantity,
      isDiluent: item.isDiluent,
      ...(mixed
        ? {
            relativePercent: item.relativePercent,
            absolutePercent: item.absolutePercent,
          }
        : {}),
    }))

    const payload = {
      name,
      ingredients: payloadIngredients,
    }

    if (mixed) {
      if (
        ingredients.some(
          (item) =>
            !Number.isFinite(item.relativePercent) ||
            item.relativePercent < 0 ||
            !Number.isFinite(item.absolutePercent) ||
            item.absolutePercent < 0 ||
            item.absolutePercent > 100
        )
      ) {
        notify(
          'error',
          'Enter valid Relative % and Absolute % for every ingredient'
        )
        return
      }

      const relativeTotal = ingredients
        .filter((item) => !item.isDiluent)
        .reduce(
          (sum, item) => sum + item.relativePercent,
          0
        )

      const absoluteTotal = ingredients.reduce(
        (sum, item) => sum + item.absolutePercent,
        0
      )

      if (Math.abs(relativeTotal - 100) > 0.15) {
        notify(
          'error',
          `Relative % for non-solvent/base materials must total 100%. Current total: ${relativeTotal.toFixed(2)}%`
        )
        return
      }

      if (Math.abs(absoluteTotal - 100) > 0.15) {
        notify(
          'error',
          `Absolute % for all ingredients must total 100%. Current total: ${absoluteTotal.toFixed(2)}%`
        )
        return
      }

      const finalQuantity = Number(outputQuantity)

      if (
        !Number.isFinite(finalQuantity) ||
        finalQuantity <= 0
      ) {
        notify(
          'error',
          'Enter the measured final Accord output quantity'
        )
        return
      }

      if (!outputUnits.includes(outputUnit)) {
        notify(
          'error',
          'Choose a valid output unit: g, ml or pcs'
        )
        return
      }

      payload.outputQuantity = finalQuantity
      payload.outputUnit = outputUnit
    } else if (!calculation.totalNonDiluent) {
      notify(
        'error',
        'Relative % cannot be calculated without a base material'
      )
      return
    }

    try {
      setSaving(true)

      await api.post('/accords', payload)

      setOpen(false)

      notify(
        'success',
        `Accord "${name}" created successfully`
      )

      await loadData()
    } catch (error) {
      notify(
        'error',
        showErrorMessage(error, 'Could not create Accord')
      )
    } finally {
      setSaving(false)
    }
  }

  const getAccordStock = (accord) =>
    Number(
      accord.currentStock ??
        accord.quantity ??
        accord.data?.currentStock ??
        accord.data?.quantity ??
        0
    )

  const getAccordUnit = (accord) =>
    accord.unit || accord.data?.unit || ''

  const getIngredientCount = (accord) =>
    accord.ingredients?.length ||
    accord.data?.ingredients?.length ||
    0

  // Search by Accord name or ingredient/material name.
  const filteredAccords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) return accords

    return accords.filter((accord) => {
      const ingredients =
        accord.ingredients ||
        accord.data?.ingredients ||
        []

      const ingredientNames = ingredients.map((ingredient) => {
        const material = ingredient.materialId

        if (material && typeof material === 'object') {
          return material.name || ''
        }

        const found = materials.find(
          (item) => item._id === material
        )

        return found?.name || ''
      })

      const searchableText = [
        accord.name || '',
        ...ingredientNames,
      ]
        .join(' ')
        .toLowerCase()

      return searchableText.includes(query)
    })
  }, [accords, materials, searchQuery])

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={800}>
            Accords
          </Typography>

          <Typography color="text.secondary">
            Create fragrance blends from your existing materials.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={openAddDialog}
        >
          Create Accord
        </Button>
      </Stack>

      {/* Accord Search */}
      <TextField
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder="Search accords or ingredients..."
        size="small"
        fullWidth
        sx={{ mb: 2, maxWidth: 520 }}
        InputProps={{
          startAdornment: (
            <Search
              sx={{
                mr: 1,
                color: 'text.secondary',
              }}
            />
          ),
          endAdornment: searchQuery ? (
            <IconButton
              size="small"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <Clear fontSize="small" />
            </IconButton>
          ) : null,
        }}
      />

      <Paper sx={{ overflow: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>
                <b>Accord Name</b>
              </TableCell>

              <TableCell>
                <b>Ingredients</b>
              </TableCell>

              <TableCell>
                <b>Current Stock</b>
              </TableCell>

              <TableCell>
                <b>Unit</b>
              </TableCell>

              <TableCell>
                <b>Created</b>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {filteredAccords.map((accord) => (
              <TableRow
                key={accord._id}
                hover
                onClick={() =>
                  navigate(`/accords/${accord._id}`)
                }
                sx={{ cursor: 'pointer' }}
              >
                <TableCell>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <Science
                      color="action"
                      fontSize="small"
                    />

                    <Typography fontWeight={600}>
                      {accord.name}
                    </Typography>
                  </Stack>
                </TableCell>

                <TableCell>
                  <Chip
                    size="small"
                    label={`${getIngredientCount(accord)} materials`}
                  />
                </TableCell>

                <TableCell>
                  {formatQuantity(getAccordStock(accord))}
                </TableCell>

                <TableCell>
                  {getAccordUnit(accord) || '—'}
                </TableCell>

                <TableCell>
                  {accord.createdAt
                    ? new Date(
                        accord.createdAt
                      ).toLocaleDateString()
                    : '—'}
                </TableCell>
              </TableRow>
            ))}

            {!loading && filteredAccords.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  align="center"
                  sx={{ py: 6 }}
                >
                  <Typography color="text.secondary">
                    {accords.length === 0
                      ? 'No accords created yet.'
                      : 'No matching accords found.'}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                  >
                    {accords.length === 0
                      ? 'Create your first accord using two or more materials.'
                      : 'Try another Accord or ingredient name.'}
                  </Typography>
                </TableCell>
              </TableRow>
            )}

            {loading && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  Loading accords...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Dialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle>
          Create New Accord
        </DialogTitle>

        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Accord Name"
              placeholder="Example: Fresh Citrus Accord"
              value={accordName}
              onChange={(event) =>
                setAccordName(event.target.value)
              }
              fullWidth
            />

            <Divider />

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="h6">
                Ingredients
              </Typography>

              <Button
                startIcon={<Add />}
                onClick={addIngredientRow}
              >
                Add Material
              </Button>
            </Stack>

            {ingredientRows.map((row, index) => {
              const selected = materials.find(
                (item) => item._id === row.materialId
              )

              const rowCalculation =
                calculation.rows[index]

              const alreadySelectedIds = ingredientRows
                .filter((_, rowIndex) => rowIndex !== index)
                .map((item) => item.materialId)

              const relativeValue = calculation.mixed
                ? row.relativePercent
                : formatPercent(
                    rowCalculation?.calculatedRelative
                  )

              const absoluteValue = calculation.mixed
                ? row.absolutePercent
                : formatPercent(
                    rowCalculation?.calculatedAbsolute
                  )

              return (
                <Paper
                  key={index}
                  variant="outlined"
                  sx={{ p: 2 }}
                >
                  <Stack spacing={2}>
                    <Stack
                      direction={{
                        xs: 'column',
                        md: 'row',
                      }}
                      spacing={2}
                      alignItems={{
                        md: 'flex-start',
                      }}
                    >
                      <Box
                        sx={{
                          flex: 2,
                          width: '100%',
                          minWidth: 180,
                        }}
                      >
                        <TextField
                          select
                          label={`Material ${index + 1}`}
                          value={row.materialId}
                          onChange={(event) =>
                            selectMaterial(
                              index,
                              event.target.value
                            )
                          }
                          fullWidth
                        >
                          {availableMaterials.map(
                            (material) => (
                              <MenuItem
                                key={material._id}
                                value={material._id}
                                disabled={alreadySelectedIds.includes(
                                  material._id
                                )}
                              >
                                {material.name}
                              </MenuItem>
                            )
                          )}
                        </TextField>

                        {selected && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                          >
                            Available: {selected.currentStock}{' '}
                            {selected.unit}
                          </Typography>
                        )}
                      </Box>

                      <TextField
                        sx={{
                          flex: 1,
                          minWidth: 125,
                        }}
                        label={
                          selected
                            ? `Quantity (${selected.unit})`
                            : 'Quantity'
                        }
                        type="number"
                        value={row.quantity}
                        onChange={(event) =>
                          updateIngredient(
                            index,
                            'quantity',
                            event.target.value
                          )
                        }
                        disabled={!selected}
                        inputProps={{
                          min: 0,
                          step: 'any',
                          max: selected
                            ? selected.currentStock
                            : undefined,
                        }}
                      />

                      <TextField
                        sx={{
                          flex: 1,
                          minWidth: 125,
                        }}
                        label="Relative %"
                        type="number"
                        value={relativeValue ?? ''}
                        onChange={(event) =>
                          updateIngredient(
                            index,
                            'relativePercent',
                            event.target.value
                          )
                        }
                        disabled={
                          !selected || !calculation.mixed
                        }
                        InputProps={{
                          readOnly: !calculation.mixed,
                        }}
                        inputProps={{
                          min: 0,
                          step: 'any',
                        }}
                        helperText={
                          calculation.mixed
                            ? 'Enter manually'
                            : 'Calculated'
                        }
                      />

                      <TextField
                        sx={{
                          flex: 1,
                          minWidth: 125,
                        }}
                        label="Absolute %"
                        type="number"
                        value={absoluteValue ?? ''}
                        onChange={(event) =>
                          updateIngredient(
                            index,
                            'absolutePercent',
                            event.target.value
                          )
                        }
                        disabled={
                          !selected || !calculation.mixed
                        }
                        InputProps={{
                          readOnly: !calculation.mixed,
                        }}
                        inputProps={{
                          min: 0,
                          max: 100,
                          step: 'any',
                        }}
                        helperText={
                          calculation.mixed
                            ? 'Enter manually'
                            : 'Calculated'
                        }
                      />

                      <IconButton
                        color="error"
                        onClick={() =>
                          removeIngredientRow(index)
                        }
                        disabled={ingredientRows.length <= 2}
                        title="Remove ingredient"
                      >
                        <Delete />
                      </IconButton>
                    </Stack>

                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(row.isDiluent)}
                          onChange={(event) =>
                            updateIngredient(
                              index,
                              'isDiluent',
                              event.target.checked
                            )
                          }
                          disabled={!selected}
                        />
                      }
                      label="Solvent / diluent (excluded from the Relative % base)"
                    />
                  </Stack>
                </Paper>
              )
            })}

            {calculation.mixed && (
              <Alert severity="warning">
                This Accord contains different measurement
                dimensions (for example, g and ml).
                Percentages cannot be calculated by adding
                these units. Enter both percentages manually
                for every ingredient and enter the measured
                final output below.
              </Alert>
            )}

            <Paper
              variant="outlined"
              sx={{ p: 2 }}
            >
              {calculation.mixed ? (
                <Stack spacing={2}>
                  <Typography
                    variant="subtitle1"
                    fontWeight={700}
                  >
                    Measured final Accord output
                  </Typography>

                  <Stack
                    direction={{
                      xs: 'column',
                      sm: 'row',
                    }}
                    spacing={2}
                  >
                    <TextField
                      label="Final output quantity"
                      type="number"
                      value={outputQuantity}
                      onChange={(event) =>
                        setOutputQuantity(event.target.value)
                      }
                      inputProps={{
                        min: 0,
                        step: 'any',
                      }}
                      fullWidth
                    />

                    <TextField
                      select
                      label="Output unit"
                      value={outputUnit}
                      onChange={(event) =>
                        setOutputUnit(event.target.value)
                      }
                      sx={{ minWidth: 140 }}
                    >
                      {outputUnits.map((unit) => (
                        <MenuItem
                          key={unit}
                          value={unit}
                        >
                          {unit}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>

                  <Typography
                    variant="caption"
                    color="text.secondary"
                  >
                    Count-based ingredients cannot be directly
                    added to gram-equivalent quantities. Enter
                    the measured output. Ingredient stock remains
                    deducted separately in each material's
                    original unit.
                  </Typography>
                </Stack>
              ) : (
                <>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                  >
                    Calculated Accord Batch Quantity
                  </Typography>

                  <Typography
                    variant="h4"
                    sx={{ mt: 1 }}
                  >
                    {formatQuantity(
                      calculation.totalAll || 0
                    )}{' '}
                    {calculation.unit}
                  </Typography>

                  <Typography
                    variant="caption"
                    color="text.secondary"
                  >
                    Relative % = ingredient quantity ÷ all
                    non-solvent/diluent quantities. Absolute %
                    = ingredient quantity ÷ all ingredient
                    quantities. For this Accord calculation,
                    1 ml is counted as 1 g-equivalent (and 1 L
                    as 1000 g-equivalents). Material stock
                    deductions retain the original units.
                  </Typography>
                </>
              )}
            </Paper>

            {materials.length === 0 && (
              <Alert severity="warning">
                No materials are available. Add materials
                before creating an Accord.
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setOpen(false)}
            disabled={saving}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={submitAccord}
            disabled={saving || materials.length === 0}
          >
            {saving ? 'Creating...' : 'Create Accord'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={() =>
          setToast((previous) => ({
            ...previous,
            open: false,
          }))
        }
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'center',
        }}
      >
        <Alert
          onClose={() =>
            setToast((previous) => ({
              ...previous,
              open: false,
            }))
          }
          severity={toast.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
