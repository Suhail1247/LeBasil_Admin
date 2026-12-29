
import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import api from '../api'

const unitFactor = {
  g: 1,
  ml: 1,
  kg: 1000,
  L: 1000,
  pcs: 1,
}

const getId = (value) => String(value?._id || value || '')
const getCategoryName = (category) =>
  typeof category === 'string' ? category : category?.name || ''
const isSolventCategory = (category) =>
  /solvent|diluent/i.test(getCategoryName(category))
const formatNumber = (value) =>
  Number.isFinite(value)
    ? Number(value.toFixed(3)).toString()
    : '0'

const getCurrentVersion = (formula) => {
  if (!formula?.versions?.length) return null

  return (
    formula.versions.find(
      (item) => item.version === formula.currentVersion
    ) || formula.versions[formula.versions.length - 1]
  )
}

const getInitialRows = (formula) => {
  const current = getCurrentVersion(formula)
  const ingredients =
    current?.ingredients || formula?.currentIngredients || []

  if (!ingredients.length) {
    return [
      {
        sourceType: 'Material',
        sourceId: '',
        quantity: '',
        isDiluent: false,
      },
      {
        sourceType: 'Material',
        sourceId: '',
        quantity: '',
        isDiluent: false,
      },
    ]
  }

  return ingredients.map((item) => ({
    sourceType:
      item.sourceType || (item.accordId ? 'Accord' : 'Material'),
    sourceId: getId(
      item.sourceType === 'Accord'
        ? item.accordId
        : item.materialId
    ),
    quantity: String(item.quantity ?? ''),
    isDiluent: Boolean(item.isDiluent),
  }))
}

export default function FormulaEditorDialog({
  open,
  onClose,
  onSaved,
  initialFormula = null,
  materials = [],
  accords = [],
}) {
  const [form, setForm] = useState({
    name: '',
    code: '',
    product: '',
    status: 'active',
    versionName: '',
    changeNotes: '',
    notes: '',
    process: '',
    yieldTarget: '',
    yieldUnit: 'g',
  })

  const [rows, setRows] = useState(getInitialRows(null))
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!open) return

    const current = getCurrentVersion(initialFormula)

    setForm({
      name: initialFormula?.name || '',
      code: initialFormula?.code || '',
      product: initialFormula?.product || '',
      status: initialFormula?.status || 'active',

      // New version details start blank.
      versionName: '',
      changeNotes: '',

      notes: initialFormula?.notes || '',
      process:
        current?.process ||
        initialFormula?.currentProcess ||
        '',
      yieldTarget:
        current?.yieldTarget ??
        initialFormula?.currentYieldTarget ??
        '',
      yieldUnit:
        current?.yieldUnit ||
        initialFormula?.currentYieldUnit ||
        'g',
    })

    setRows(getInitialRows(initialFormula))
    setToast(null)
  }, [open, initialFormula])

  const getSource = (row) => {
    if (!row.sourceId) return null

    return row.sourceType === 'Accord'
      ? accords.find((item) => item._id === row.sourceId)
      : materials.find((item) => item._id === row.sourceId)
  }

  const calculated = useMemo(() => {
    const items = rows.map((row) => {
      const source =
        row.sourceType === 'Accord'
          ? accords.find((item) => item._id === row.sourceId)
          : materials.find((item) => item._id === row.sourceId)

      const unit = source?.unit || 'g'
      const quantity = Number(row.quantity)
      const factor = unitFactor[unit] || 1

      const equivalent =
        Number.isFinite(quantity) && quantity > 0
          ? quantity * factor
          : 0

      return {
        ...row,
        source,
        unit,
        equivalent,
      }
    })

    const total = items.reduce(
      (sum, item) => sum + item.equivalent,
      0
    )

    const baseTotal = items
      .filter((item) => !item.isDiluent)
      .reduce(
        (sum, item) => sum + item.equivalent,
        0
      )

    return {
      total,
      baseTotal,
      items: items.map((item) => ({
        ...item,
        relativePercent:
          baseTotal > 0
            ? (item.equivalent / baseTotal) * 100
            : 0,
        absolutePercent:
          total > 0
            ? (item.equivalent / total) * 100
            : 0,
      })),
    }
  }, [rows, materials, accords])

  const updateRow = (index, patch) => {
    setRows((previous) =>
      previous.map((row, i) =>
        i === index ? { ...row, ...patch } : row
      )
    )
  }

  const addRow = () =>
    setRows((previous) => [
      ...previous,
      {
        sourceType: 'Material',
        sourceId: '',
        quantity: '',
        isDiluent: false,
      },
    ])

  const removeRow = (index) =>
    setRows((previous) =>
      previous.filter((_, i) => i !== index)
    )

  const notifyError = (message) =>
    setToast({ severity: 'error', message })

  const save = async () => {
    const name = form.name.trim()

    if (!name) {
      return notifyError('Enter a Formula name')
    }

    if (rows.length < 2) {
      return notifyError(
        'A Formula requires at least two ingredients'
      )
    }

    const prepared = calculated.items

    if (
      prepared.some(
        (item) =>
          !item.sourceId ||
          !item.source ||
          !Number.isFinite(Number(item.quantity)) ||
          Number(item.quantity) <= 0
      )
    ) {
      return notifyError(
        'Select an ingredient and enter a valid quantity for every row'
      )
    }

    const seen = new Set()

    for (const item of prepared) {
      const key = `${item.sourceType}:${item.sourceId}`

      if (seen.has(key)) {
        return notifyError(
          'Select each Material or Accord only once'
        )
      }

      seen.add(key)

      const available = Number(
        item.source.inventoryItem?.quantity ??
        item.source.currentStock ??
        0
      )

      if (Number(item.quantity) > available) {
        return notifyError(
          `Insufficient stock for ${item.source.name}. Available: ${available} ${item.unit}`
        )
      }

      if (!unitFactor[item.unit]) {
        return notifyError(
          `Unsupported unit for ${item.source.name}: ${item.unit}`
        )
      }
    }

    if (calculated.baseTotal <= 0) {
      return notifyError(
        'A Formula must contain at least one non-solvent ingredient'
      )
    }

    const ingredients = prepared.map((item) => ({
      sourceType: item.sourceType,

      ...(item.sourceType === 'Accord'
        ? { accordId: item.sourceId }
        : { materialId: item.sourceId }),

      materialName: item.source.name,
      quantity: Number(item.quantity),
      unit: item.unit,
      quantityInBaseUnit: item.equivalent,
      isDiluent: Boolean(item.isDiluent),
      relativePercent: Number(
        item.relativePercent.toFixed(4)
      ),
      absolutePercent: Number(
        item.absolutePercent.toFixed(4)
      ),
      percentage: Number(
        item.absolutePercent.toFixed(4)
      ),
    }))

    const yieldTarget =
      form.yieldTarget === ''
        ? undefined
        : Number(form.yieldTarget)

    if (
      yieldTarget !== undefined &&
      (!Number.isFinite(yieldTarget) || yieldTarget <= 0)
    ) {
      return notifyError(
        'Yield target must be greater than zero'
      )
    }

    const payload = {
      ...form,
      name,
      versionName: form.versionName.trim(),
      changeNotes: form.changeNotes,
      ingredients,
      yieldTarget,
    }

    try {
      setSaving(true)

      if (initialFormula?._id) {
        await api.put(
          `/formulas/${initialFormula._id}`,
          payload
        )
      } else {
        await api.post('/formulas', payload)
      }

      await onSaved?.(name)
      onClose()
    } catch (error) {
      notifyError(
        error.response?.data?.message ||
        'Could not save Formula'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={() => !saving && onClose()}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle>
          {initialFormula
            ? `Create New Version — ${initialFormula.name}`
            : 'Create Formula'}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: '2fr 1fr 1fr 1fr',
                },
                gap: 2,
              }}
            >
              <TextField
                label="Formula Name"
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                  })
                }
                fullWidth
              />

              <TextField
                label="Code"
                value={form.code}
                onChange={(e) =>
                  setForm({
                    ...form,
                    code: e.target.value,
                  })
                }
                fullWidth
              />

              <TextField
                label="Product"
                value={form.product}
                onChange={(e) =>
                  setForm({
                    ...form,
                    product: e.target.value,
                  })
                }
                fullWidth
              />

              <TextField
                select
                label="Status"
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value,
                  })
                }
                fullWidth
              >
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="archived">Archived</MenuItem>
              </TextField>
            </Box>

            {/* VERSION DETAILS */}
            <Box
              sx={{
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
              }}
            >
              <Typography variant="h6" sx={{ mb: 2 }}>
                Version Details
              </Typography>

              <Stack spacing={2}>
                <TextField
                  label="Version Name"
                  placeholder="e.g. Summer Edition, Improved Longevity"
                  value={form.versionName}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      versionName: e.target.value,
                    })
                  }
                  fullWidth
                  helperText="Give this version a meaningful name. Leave blank to use the automatic version number."
                />

                <TextField
                  label="Change Notes"
                  placeholder="Describe what changed in this version..."
                  value={form.changeNotes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      changeNotes: e.target.value,
                    })
                  }
                  multiline
                  minRows={2}
                  fullWidth
                />
              </Stack>
            </Box>

            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              spacing={2}
            >
              <Typography variant="h6">
                Formula Ingredients
              </Typography>

              <Button onClick={addRow}>
                Add Ingredient
              </Button>
            </Stack>

            {calculated.items.map((row, index) => {
              const available = row.source
                ? Number(
                    row.source.inventoryItem?.quantity ??
                    row.source.currentStock ??
                    0
                  )
                : 0

              const duplicateIds = rows
                .filter(
                  (_, i) =>
                    i !== index &&
                    rows[i].sourceType === row.sourceType
                )
                .map((item) => item.sourceId)

              return (
                <Box
                  key={index}
                  sx={{
                    p: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                  }}
                >
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        sm: '1fr 2fr 1fr 1fr 1fr',
                      },
                      gap: 2,
                      alignItems: 'center',
                    }}
                  >
                    <TextField
                      select
                      label="Source"
                      value={row.sourceType}
                      onChange={(e) =>
                        updateRow(index, {
                          sourceType: e.target.value,
                          sourceId: '',
                          quantity: '',
                          isDiluent: false,
                        })
                      }
                      fullWidth
                    >
                      <MenuItem value="Material">
                        Material
                      </MenuItem>

                      <MenuItem value="Accord">
                        Accord
                      </MenuItem>
                    </TextField>

                    <TextField
                      select
                      label={
                        row.sourceType === 'Accord'
                          ? 'Select Accord'
                          : 'Select Material'
                      }
                      value={row.sourceId}
                      onChange={(e) => {
                        const nextId = e.target.value

                        const source =
                          row.sourceType === 'Accord'
                            ? accords.find(
                                (item) => item._id === nextId
                              )
                            : materials.find(
                                (item) => item._id === nextId
                              )

                        updateRow(index, {
                          sourceId: nextId,
                          isDiluent:
                            row.sourceType === 'Material'
                              ? isSolventCategory(
                                  source?.category
                                )
                              : false,
                        })
                      }}
                      fullWidth
                    >
                      {(
                        row.sourceType === 'Accord'
                          ? accords
                          : materials
                      ).map((item) => (
                        <MenuItem
                          key={item._id}
                          value={item._id}
                          disabled={duplicateIds.includes(
                            item._id
                          )}
                        >
                          {item.name}
                        </MenuItem>
                      ))}
                    </TextField>

                    <TextField
                      type="number"
                      label={`Quantity (${row.unit})`}
                      value={row.quantity}
                      onChange={(e) =>
                        updateRow(index, {
                          quantity: e.target.value,
                        })
                      }
                      inputProps={{
                        min: 0,
                        step: 'any',
                        max: available || undefined,
                      }}
                      fullWidth
                    />

                    <Box>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                      >
                        Available
                      </Typography>

                      <Typography>
                        {row.source
                          ? `${formatNumber(available)} ${row.unit}`
                          : '—'}
                      </Typography>
                    </Box>

                    <Button
                      color="error"
                      onClick={() => removeRow(index)}
                      disabled={rows.length <= 2}
                    >
                      Remove
                    </Button>
                  </Box>

                  {row.sourceType === 'Material' &&
                    row.source && (
                      <FormControlLabel
                        sx={{ mt: 1 }}
                        control={
                          <Checkbox
                            checked={Boolean(row.isDiluent)}
                            onChange={(e) =>
                              updateRow(index, {
                                isDiluent: e.target.checked,
                              })
                            }
                          />
                        }
                        label="Treat as solvent / diluent"
                      />
                    )}

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 0.5 }}
                  >
                    Relative: {formatNumber(row.relativePercent)}%
                    &nbsp; | &nbsp;
                    Absolute: {formatNumber(row.absolutePercent)}%
                  </Typography>
                </Box>
              )
            })}

            <Alert severity="info">
              Percentages use gram-equivalent calculation:
              1g = 1ml, 1kg = 1L = 1,000 equivalents.
              This is a formulation convention, not a
              density-based mass conversion. Solvent/diluent
              ingredients are included in Absolute %; Relative %
              uses the total of non-diluent ingredients as its
              denominator.
            </Alert>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: '1fr 3fr',
                },
                gap: 2,
              }}
            >
              <Stack direction="row" spacing={1}>
                <TextField
                  label="Yield Target"
                  type="number"
                  value={form.yieldTarget}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      yieldTarget: e.target.value,
                    })
                  }
                  inputProps={{
                    min: 0,
                    step: 'any',
                  }}
                  fullWidth
                />

                <TextField
                  select
                  label="Unit"
                  value={form.yieldUnit}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      yieldUnit: e.target.value,
                    })
                  }
                  sx={{ minWidth: 110 }}
                >
                  {['g', 'kg', 'ml', 'L', 'pcs'].map(
                    (unit) => (
                      <MenuItem key={unit} value={unit}>
                        {unit}
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Stack>

              <TextField
                label="Process / Preparation Instructions"
                value={form.process}
                onChange={(e) =>
                  setForm({
                    ...form,
                    process: e.target.value,
                  })
                }
                multiline
                minRows={2}
                fullWidth
              />
            </Box>

            <TextField
              label="Formula Notes"
              value={form.notes}
              onChange={(e) =>
                setForm({
                  ...form,
                  notes: e.target.value,
                })
              }
              multiline
              minRows={2}
              fullWidth
            />

            <Alert severity="warning">
              Saving a Formula creates or versions a recipe only.
              It does not deduct stock. Ingredient stock is
              deducted when a Production batch is created.
            </Alert>
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={save}
            disabled={saving}
          >
            {saving
              ? 'Saving...'
              : initialFormula
                ? 'Save New Version'
                : 'Create Formula'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={5000}
        onClose={() => setToast(null)}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'center',
        }}
      >
        {toast ? (
          <Alert
            severity={toast.severity}
            onClose={() => setToast(null)}
            sx={{ width: '100%' }}
          >
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  )
}
