import { useEffect, useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
} from '@mui/material'
import { Delete, Edit } from '@mui/icons-material'

import api from '../api'

const units = ['g', 'kg', 'ml', 'L', 'pcs']
const odorImpactOptions = ['High', 'Medium', 'Low']
const numericFields = [
  'reorderLevel', 'costPerGram', 'ifraLimit', 'boilingPoint',
  'euLimit', 'bisLimit', 'molecularWeight',
]

const asCategoryId = (category) =>
  typeof category === 'object' && category !== null
    ? category._id || ''
    : category || ''

const asCategoryName = (category) =>
  typeof category === 'object' && category !== null
    ? category.name || ''
    : String(category || '')

const messageFrom = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback

export default function MaterialDetailsActions({ material, onUpdated, onDeleted }) {
  const [editOpen, setEditOpen] = useState(false)
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' })

  const notify = (severity, message) => setToast({ open: true, severity, message })

  const categoryName = useMemo(() => {
    const selected = categories.find((item) => item._id === form.category)
    return selected?.name || asCategoryName(material?.category)
  }, [categories, form.category, material?.category])

  const isSolvent = /solvent/i.test(categoryName)
  const isDiluted = Boolean(material?.isDiluted)

  useEffect(() => {
    if (!material) return
    setForm({
      name: material.name || '',
      casNumber: material.casNumber || '',
      category: asCategoryId(material.category),
      supplier: material.supplier || '',
      unit: material.unit || 'g',
      reorderLevel: material.reorderLevel ?? 0,
      costPerGram: material.costPerGram ?? 0,
      ifraLimit: material.ifraLimit ?? 0,
      euLimit: material.euLimit ?? 0,
      bisLimit: material.bisLimit ?? 0,
      boilingPoint: material.boilingPoint ?? '',
      date: material.date ? String(material.date).slice(0, 10) : '',
      fragranceNote: material.fragranceNote || '',
      description: material.description || '',
      odorImpact: material.odorImpact || '',
      odorSubstantivity: material.odorSubstantivity || '',
      recommendedDilution: material.recommendedDilution || '',
      solubleIn: material.solubleIn || '',
      molecularWeight: material.molecularWeight ?? '',
      odorDescription: material.odorDescription || '',
    })
  }, [material])

  const openEditor = async () => {
    try {
      const response = await api.get('/material-categories')
      setCategories(Array.isArray(response.data) ? response.data : [])
    } catch {
      setCategories([])
    }
    setEditOpen(true)
  }

  const change = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const save = async () => {
    if (!String(form.name || '').trim()) return notify('error', 'Material name is required')
    if (!form.category) return notify('error', 'Select a material category')

    const payload = { ...form, name: String(form.name).trim() }
    numericFields.forEach((key) => {
      payload[key] = payload[key] === '' || payload[key] == null ? undefined : Number(payload[key])
    })
    payload.odorImpact = payload.odorImpact || undefined

    try {
      setSaving(true)
      await api.put(`/materials/${material._id}`, payload)
      setEditOpen(false)
      await onUpdated?.()
      notify('success', 'Material updated successfully')
    } catch (error) {
      notify('error', messageFrom(error, 'Could not update material'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    const confirmed = window.confirm(
      `Delete "${material.name}" and its linked inventory item? This cannot be undone.`
    )
    if (!confirmed) return
    try {
      setDeleting(true)
      await api.delete(`/materials/${material._id}`)
      onDeleted?.()
    } catch (error) {
      notify('error', messageFrom(error, 'Could not delete material'))
    } finally {
      setDeleting(false)
    }
  }

  if (!material) return null

  const textField = (key, label, options = {}) => (
    <TextField
      key={key}
      label={label}
      value={form[key] ?? ''}
      onChange={(event) => change(key, event.target.value)}
      fullWidth
      {...options}
    />
  )

  return (
    <>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" startIcon={<Edit />} onClick={openEditor}>Edit Material</Button>
        <Button variant="outlined" color="error" startIcon={<Delete />} onClick={remove} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete Material'}
        </Button>
      </Stack>

      <Dialog open={editOpen} onClose={() => !saving && setEditOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Edit Material</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {textField('name', 'Material Name')}
            {textField('casNumber', 'CAS Number')}

            <TextField select label="Category" value={form.category || ''} onChange={(event) => change('category', event.target.value)} fullWidth>
              {categories.map((category) => <MenuItem key={category._id} value={category._id}>{category.name}</MenuItem>)}
              {form.category && !categories.some((item) => item._id === form.category) && (
                <MenuItem value={form.category}>{categoryName || 'Current category'}</MenuItem>
              )}
            </TextField>

            {textField('supplier', 'Supplier')}

            <TextField select label="Unit" value={form.unit || 'g'} onChange={(event) => change('unit', event.target.value)} fullWidth>
              {units.map((unit) => <MenuItem key={unit} value={unit}>{unit}</MenuItem>)}
            </TextField>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {textField('reorderLevel', 'Reorder Level', { type: 'number', inputProps: { min: 0, step: 'any' } })}
              {textField('costPerGram', 'Cost / Gram', { type: 'number', inputProps: { min: 0, step: 'any' } })}
            </Stack>

            {!isSolvent && (
              <>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  {textField('ifraLimit', 'IFRA Limit (%)', { type: 'number', inputProps: { min: 0, step: 'any' } })}
                  {textField('solubleIn', 'Soluble In')}
                </Stack>
                {!isDiluted && (
                  <>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                      {textField('boilingPoint', 'Boiling Point', { type: 'number', inputProps: { step: 'any' } })}
                      {textField('euLimit', 'EU Limit (%)', { type: 'number', inputProps: { min: 0, step: 'any' } })}
                      {textField('bisLimit', 'BIS Limit (%)', { type: 'number', inputProps: { min: 0, step: 'any' } })}
                    </Stack>
                    {textField('fragranceNote', 'Fragrance Note')}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                      <TextField select label="Odor Impact" value={form.odorImpact || ''} onChange={(event) => change('odorImpact', event.target.value)} fullWidth>
                        {odorImpactOptions.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
                      </TextField>
                      {textField('odorSubstantivity', 'Odor Substantivity')}
                    </Stack>
                    {textField('recommendedDilution', 'Recommended Dilution')}
                  </>
                )}
              </>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {textField('molecularWeight', 'Molecular Weight', { type: 'number', inputProps: { min: 0, step: 'any' } })}
              {textField('date', 'Date', { type: 'date', InputLabelProps: { shrink: true } })}
            </Stack>

            {isDiluted && textField('odorDescription', 'Odor Description')}
            {textField('description', 'Description', { multiline: true, minRows: 3 })}

            <Alert severity="info">
              Current stock is not editable here. Use Add Stock or the stock transaction workflow to change stock quantities.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={toast.open} autoHideDuration={5000} onClose={() => setToast((current) => ({ ...current, open: false }))} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert severity={toast.severity} variant="filled" onClose={() => setToast((current) => ({ ...current, open: false }))} sx={{ width: '100%' }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  )
}
