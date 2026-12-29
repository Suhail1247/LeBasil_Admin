
import { useEffect, useState } from 'react'
import MaterialDetailsActions from '../components/MaterialDetailsActions'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'

import { ArrowBack, Add, Science, Edit } from '@mui/icons-material'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api'

const materialUnits = ['g', 'kg', 'ml', 'L', 'pcs']

const getCategoryName = (category) => {
  if (!category) return ''
  if (typeof category === 'string') return category
  return category.name || ''
}

const isSolventMaterial = (material) =>
  ['solvent', 'solvents'].includes(
    getCategoryName(material?.category)
      .trim()
      .toLowerCase()
  )

export default function MaterialDetails() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [material, setMaterial] = useState(null)
  const [stockHistory, setStockHistory] = useState([])
  const [allMaterials, setAllMaterials] = useState([])

  const [error, setError] = useState('')
  const [stockError, setStockError] = useState('')
  const [dilutionError, setDilutionError] = useState('')

  const [stockDialog, setStockDialog] = useState(false)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockNote, setStockNote] = useState('')
  const [savingStock, setSavingStock] = useState(false)

  const [dilutionEnabled, setDilutionEnabled] = useState(false)
  const [dilutionDialog, setDilutionDialog] = useState(false)
  const [savingDilution, setSavingDilution] = useState(false)

  // Edit material
  const [editDialog, setEditDialog] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')
  const [materialCategories, setMaterialCategories] = useState([])
  const [editForm, setEditForm] = useState({})

  // SDS document management (original materials only)
  const [sdsFile, setSdsFile] = useState(null)
  const [sdsBusy, setSdsBusy] = useState(false)
  const [sdsError, setSdsError] = useState('')

  const [dilutionForm, setDilutionForm] = useState({
    solventId: '',
    materialQuantity: '',
    solventQuantity: '',
    date: new Date().toISOString().slice(0, 10),
    odorDescription: '',
  })

  // Load material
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

  // Load stock history
  const loadStockHistory = async () => {
    try {
      setStockError('')

      const response = await api.get(
        `/materials/${id}/stock-history`
      )

      setStockHistory(response.data || [])
    } catch (e) {
      setStockError(
        e.response?.data?.message ||
        'Could not load stock history'
      )
    }
  }

  // Load all materials to find available solvents
  const loadMaterials = async () => {
    try {
      const response = await api.get('/materials')
      setAllMaterials(response.data || [])
    } catch (e) {
      console.error(
        'Could not load materials for dilution',
        e
      )
    }
  }

  useEffect(() => {
    loadMaterial()
    loadStockHistory()
    loadMaterials()
  }, [id])

  // Available solvents
  const solventMaterials = allMaterials.filter(
    (item) => isSolventMaterial(item)
  )

  const selectedSolvent = solventMaterials.find(
    (item) => item._id === dilutionForm.solventId
  )

  const currentStock = Number(
    material?.currentStock || 0
  )

  const updateDilutionField = (key, value) => {
    setDilutionForm((previous) => ({
      ...previous,
      [key]: value,
    }))
  }

  // Load material categories for the edit form
  const loadMaterialCategories = async () => {
    try {
      const response = await api.get('/material-categories')
      setMaterialCategories(response.data || [])
    } catch (e) {
      console.error('Could not load material categories', e)
    }
  }

  // Open the edit dialog with the current material values
  const openEditDialog = async () => {
    setEditError('')
    setSdsError('')
    setSdsFile(null)

    if (!materialCategories.length) {
      await loadMaterialCategories()
    }

    setEditForm({
      name: material.name || '',
      casNumber: material.casNumber || '',
      category:
        typeof material.category === 'object'
          ? material.category?._id || ''
          : material.category || '',
      supplier: material.supplier || '',
      unit: material.unit || 'g',
      reorderLevel: material.reorderLevel ?? 0,
      costPerGram: material.costPerGram ?? 0,
      ifraLimit: material.ifraLimit ?? 0,
      euLimit: material.euLimit ?? 0,
      bisLimit: material.bisLimit ?? 0,
      boilingPoint: material.boilingPoint ?? '',
      date: material.date
        ? new Date(material.date).toISOString().slice(0, 10)
        : '',
      fragranceNote: material.fragranceNote || '',
      odorImpact: material.odorImpact || '',
      odorSubstantivity: material.odorSubstantivity || '',
      recommendedDilution: material.recommendedDilution || '',
      solubleIn: material.solubleIn || '',
      molecularWeight: material.molecularWeight ?? '',
      description: material.description || '',
    })

    setEditDialog(true)
  }

  const updateEditField = (key, value) => {
    setEditForm((previous) => ({
      ...previous,
      [key]: value,
    }))
  }

  // Save material details without changing its inventory stock
  const handleSaveEdit = async () => {
    if (!String(editForm.name || '').trim()) {
      setEditError('Material name is required')
      return
    }

    try {
      setSavingEdit(true)
      setEditError('')

      const payload = {
        ...editForm,
        name: editForm.name.trim(),
        reorderLevel: Number(editForm.reorderLevel || 0),
        costPerGram: Number(editForm.costPerGram || 0),
        ifraLimit: Number(editForm.ifraLimit || 0),
        euLimit: Number(editForm.euLimit || 0),
        bisLimit: Number(editForm.bisLimit || 0),
        boilingPoint:
          editForm.boilingPoint === ''
            ? undefined
            : Number(editForm.boilingPoint),
        molecularWeight:
          editForm.molecularWeight === ''
            ? undefined
            : Number(editForm.molecularWeight),
        date: editForm.date || null,
      }

      await api.put(`/materials/${id}`, payload)

      setEditDialog(false)
      await loadMaterial()
    } catch (e) {
      setEditError(
        e.response?.data?.message || 'Could not update material'
      )
    } finally {
      setSavingEdit(false)
    }
  }

  // Upload or replace the SDS PDF for this original material.
  const handleSdsUpload = async () => {
    if (!sdsFile) {
      setSdsError('Please choose a PDF file first')
      return
    }

    const isPdf =
      sdsFile.type === 'application/pdf' ||
      sdsFile.name.toLowerCase().endsWith('.pdf')

    if (!isPdf) {
      setSdsError('Only PDF files are allowed')
      return
    }

    if (sdsFile.size > 10 * 1024 * 1024) {
      setSdsError('The PDF must be 10 MB or smaller')
      return
    }

    try {
      setSdsBusy(true)
      setSdsError('')

      const formData = new FormData()
      formData.append('sds', sdsFile)

      await api.post(`/materials/${id}/sds`, formData)

      setSdsFile(null)
      await loadMaterial()
    } catch (e) {
      setSdsError(
        e.response?.data?.message || 'Could not upload SDS document'
      )
    } finally {
      setSdsBusy(false)
    }
  }

  // Retrieve the private SDS through the authenticated API client.
  const handleSdsAccess = async (download = false) => {
    try {
      setSdsBusy(true)
      setSdsError('')

      const response = await api.get(`/materials/${id}/sds`, {
        responseType: 'blob',
        params: download ? { download: 1 } : undefined,
      })

      const blobUrl = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = blobUrl
      link.target = download ? '_self' : '_blank'
      link.rel = 'noopener noreferrer'

      if (download) {
        link.download = material.sds?.originalName || 'safety-data-sheet.pdf'
      }

      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000)
    } catch (e) {
      setSdsError(
        e.response?.data?.message || 'Could not open SDS document'
      )
    } finally {
      setSdsBusy(false)
    }
  }

  const handleSdsRemove = async () => {
    const confirmed = window.confirm(
      'Remove the SDS document from this material?'
    )
    if (!confirmed) return

    try {
      setSdsBusy(true)
      setSdsError('')

      await api.delete(`/materials/${id}/sds`)
      setSdsFile(null)
      await loadMaterial()
    } catch (e) {
      setSdsError(
        e.response?.data?.message || 'Could not remove SDS document'
      )
    } finally {
      setSdsBusy(false)
    }
  }

  // Add incoming stock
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
        loadMaterials(),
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

  // Dilution toggle
  const handleDilutionToggle = (event) => {
    const enabled = event.target.checked

    setDilutionEnabled(enabled)
    setDilutionError('')

    if (enabled) {
      setDilutionForm({
        solventId: solventMaterials[0]?._id || '',
        materialQuantity: '',
        solventQuantity: '',
        date: new Date().toISOString().slice(0, 10),
        odorDescription: '',
      })

      setDilutionDialog(true)
    } else {
      setDilutionDialog(false)
    }
  }

  const closeDilutionDialog = () => {
    if (savingDilution) return

    setDilutionDialog(false)
    setDilutionEnabled(false)
    setDilutionError('')
  }

  // Submit dilution
  const handleDilution = async () => {
    const materialQuantity = Number(
      dilutionForm.materialQuantity
    )

    const solventQuantity = Number(
      dilutionForm.solventQuantity
    )

    if (!dilutionForm.solventId) {
      setDilutionError('Please select a solvent')
      return
    }

    if (!Number.isFinite(materialQuantity) || materialQuantity <= 0) {
      setDilutionError('Enter a valid base material quantity')
      return
    }

    if (materialQuantity > currentStock) {
      setDilutionError(
        `Available stock: ${currentStock} ${material.unit}`
      )
      return
    }

    if (!Number.isFinite(solventQuantity) || solventQuantity <= 0) {
      setDilutionError('Enter a valid solvent quantity')
      return
    }

    if (
      selectedSolvent &&
      solventQuantity > Number(selectedSolvent.currentStock || 0)
    ) {
      setDilutionError(
        `Available stock: ${selectedSolvent.currentStock} ${selectedSolvent.unit}`
      )
      return
    }

    try {
      setSavingDilution(true)
      setDilutionError('')

      await api.post(`/materials/${id}/dilute`, {
        solventId: dilutionForm.solventId,
        materialQuantity,
        solventQuantity,
        date: dilutionForm.date,
        odorDescription: dilutionForm.odorDescription,
      })

      setDilutionDialog(false)
      setDilutionEnabled(false)

      await Promise.all([
        loadMaterial(),
        loadStockHistory(),
        loadMaterials(),
      ])
    } catch (e) {
      setDilutionError(
        e.response?.data?.message ||
        'Could not complete dilution'
      )
    } finally {
      setSavingDilution(false)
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

  const reorderLevel = Number(
    material.reorderLevel || 0
  )

  const isSolvent = isSolventMaterial(material)

  let stockStatus = 'Available'
  let stockStatusColor = 'success'

  if (currentStock <= 0) {
    stockStatus = 'Out of Stock'
    stockStatusColor = 'error'
  } else if (currentStock <= reorderLevel) {
    stockStatus = 'Low Stock'
    stockStatusColor = 'warning'
  }

  const sourceId =
    typeof material.dilutedFrom === 'string'
      ? material.dilutedFrom
      : material.dilutedFrom?._id

  const solventId =
    typeof material.dilutionSolvent === 'string'
      ? material.dilutionSolvent
      : material.dilutionSolvent?._id

  const sourceMaterial = allMaterials.find(
    (item) => item._id === sourceId
  )

  const dilutionSolvent = allMaterials.find(
    (item) => item._id === solventId
  )

  const details = [
    ['CAS No', material.casNumber],
    ['Supplier', material.supplier],
    ['Unit', material.unit],
    ['Reorder Level', `${reorderLevel} ${material.unit || ''}`],
    ['Cost / Gram', material.costPerGram],

    [
      'Date',
      material.date
        ? new Date(material.date).toLocaleDateString()
        : '',
    ],

    ...(!isSolvent
      ? [
          ['IFRA Limit (%)', material.ifraLimit],
          ['Boiling Point (°C)', material.boilingPoint],
          ['EU Limit (%)', material.euLimit],
          ['BIS Limit (%)', material.bisLimit],
          ['Fragrance Note', material.fragranceNote],
          ['Odor Impact', material.odorImpact],
          ['Odor Substantivity', material.odorSubstantivity],
          ['Recommended Dilution', material.recommendedDilution],
          ['Soluble In', material.solubleIn],
        ]
      : []),

    ['Molecular Weight', material.molecularWeight],
  ]

  const dilutionDetails =
    material.dilutionDetails || {}

  const isDeduction = (type) =>
    [
      'Dilution Deduction',
      'Production Deduction',
    ].includes(type)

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
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
          >
            <Box
              sx={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                backgroundColor:
                  material.category.color || '#E0E0E0',
                border: '1px solid rgba(0,0,0,0.12)',
              }}
            />

            <Typography color="text.secondary">
              {getCategoryName(material.category)}
            </Typography>
          </Stack>
        )}

        {material.isDiluted && (
          <Chip
            label="Diluted Material"
            color="info"
            size="small"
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

      {/* Stock Management */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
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
              Add incoming stock or dilute this material
              into a separate stock item.
            </Typography>
          </Box>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            alignItems={{ sm: 'center' }}
          >
            {!isSolvent && !material.isDiluted && (
              <FormControlLabel
                control={
                  <Switch
                    checked={dilutionEnabled}
                    onChange={handleDilutionToggle}
                    disabled={
                      currentStock <= 0 ||
                      savingDilution
                    }
                  />
                }
                label="Dilute"
              />
            )}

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
        </Stack>
      </Paper>

      {/* Dilution Information */}
      {material.isDiluted && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography
            variant="h6"
            sx={{ mb: 2 }}
          >
            Dilution Information
          </Typography>

          <Grid container spacing={3}>
            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Base Material
              </Typography>

              <Typography>
                {sourceMaterial?.name ||
                  material.dilutedFrom?.name ||
                  '—'}
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Solvent
              </Typography>

              <Typography>
                {dilutionSolvent?.name ||
                  material.dilutionSolvent?.name ||
                  '—'}
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Concentration
              </Typography>

              <Typography>
                {material.dilutionConcentration ?? '—'}%
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Base Quantity Used
              </Typography>

              <Typography>
                {dilutionDetails.baseQuantity ?? '—'}{' '}
                {dilutionDetails.baseUnit || ''}
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Solvent Quantity Used
              </Typography>

              <Typography>
                {dilutionDetails.solventQuantity ?? '—'}{' '}
                {dilutionDetails.solventUnit || ''}
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Dilution Date
              </Typography>

              <Typography>
                {material.dilutionDate
                  ? new Date(
                      material.dilutionDate
                    ).toLocaleDateString()
                  : '—'}
              </Typography>
            </Grid>

            <Grid item xs={12}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Odor Description
              </Typography>

              <Typography>
                {material.odorDescription || '—'}
              </Typography>
            </Grid>
          </Grid>
        </Paper>
      )}

      {/* Material Details */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 3 }}
        >
          <Typography variant="h6">
            Material Details
          </Typography>

          <Button
            variant="outlined"
            startIcon={<Edit />}
            onClick={openEditDialog}
          >
            Edit
          </Button>
        </Stack>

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
      {/* SDS Document */}
      {!material.isDiluted && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h6">
                Safety Data Sheet (SDS)
              </Typography>

              {material.sds?.originalName ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  Attached: {material.sds.originalName}
                </Typography>
              ) : (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  No SDS document uploaded.
                </Typography>
              )}
            </Box>

            {material.sds?.originalName && (
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
              >
                <Button
                  variant="outlined"
                  onClick={() => handleSdsAccess(false)}
                  disabled={sdsBusy}
                >
                  View PDF
                </Button>

                <Button
                  variant="contained"
                  onClick={() => handleSdsAccess(true)}
                  disabled={sdsBusy}
                >
                  Download PDF
                </Button>
              </Stack>
            )}
          </Stack>

          {sdsError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {sdsError}
            </Alert>
          )}
        </Paper>
      )}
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
                    {isDeduction(transaction.type)
                      ? '−'
                      : '+'}
                    {transaction.quantity}{' '}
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

      {/* Edit Material Dialog */}
      <Dialog
        open={editDialog}
        onClose={() => !savingEdit && setEditDialog(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Edit Material</DialogTitle>

        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {[
              ['name', 'Material Name'],
              ['casNumber', 'CAS Number'],
              ['supplier', 'Supplier'],
              ['reorderLevel', 'Reorder Level'],
              ['costPerGram', 'Cost / Gram'],
              ['ifraLimit', 'IFRA Limit (%)'],
              ['euLimit', 'EU Limit (%)'],
              ['bisLimit', 'BIS Limit (%)'],
              ['boilingPoint', 'Boiling Point (°C)'],
              ['fragranceNote', 'Fragrance Note'],
              ['odorImpact', 'Odor Impact'],
              ['odorSubstantivity', 'Odor Substantivity'],
              ['recommendedDilution', 'Recommended Dilution'],
              ['solubleIn', 'Soluble In'],
              ['molecularWeight', 'Molecular Weight'],
            ].map(([key, label]) => {
              const numericFields = [
                'reorderLevel',
                'costPerGram',
                'ifraLimit',
                'euLimit',
                'bisLimit',
                'boilingPoint',
                'molecularWeight',
              ]

              return (
                <Grid item xs={12} sm={6} key={key}>
                  <TextField
                    fullWidth
                    label={label}
                    type={numericFields.includes(key) ? 'number' : 'text'}
                    value={editForm[key] ?? ''}
                    onChange={(e) =>
                      updateEditField(key, e.target.value)
                    }
                    inputProps={
                      numericFields.includes(key)
                        ? { min: 0, step: 'any' }
                        : undefined
                    }
                  />
                </Grid>
              )
            })}

            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                label="Category"
                value={editForm.category || ''}
                onChange={(e) =>
                  updateEditField('category', e.target.value)
                }
              >
                {materialCategories.map((category) => (
                  <MenuItem key={category._id} value={category._id}>
                    {category.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                label="Unit"
                value={editForm.unit || 'g'}
                onChange={(e) =>
                  updateEditField('unit', e.target.value)
                }
              >
                {materialUnits.map((unit) => (
                  <MenuItem key={unit} value={unit}>
                    {unit}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="date"
                label="Date"
                value={editForm.date || ''}
                onChange={(e) =>
                  updateEditField('date', e.target.value)
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                minRows={3}
                label="Description"
                value={editForm.description || ''}
                onChange={(e) =>
                  updateEditField('description', e.target.value)
                }
              />
            </Grid>
          </Grid>

          {!material.isDiluted && (
            <Paper variant="outlined" sx={{ p: 2, mt: 3 }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }}>
                Safety Data Sheet (SDS)
              </Typography>

              {material.sds?.originalName ? (
                <Stack spacing={1.5}>
                  <Typography variant="body2">
                    Current file: <strong>{material.sds.originalName}</strong>
                  </Typography>

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <Button
                      variant="outlined"
                      onClick={() => handleSdsAccess(false)}
                      disabled={sdsBusy}
                    >
                      View PDF
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => handleSdsAccess(true)}
                      disabled={sdsBusy}
                    >
                      Download PDF
                    </Button>
                    <Button
                      color="error"
                      variant="outlined"
                      onClick={handleSdsRemove}
                      disabled={sdsBusy}
                    >
                      Remove SDS
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No SDS document attached.
                </Typography>
              )}

              <Box sx={{ mt: 2 }}>
                <Button
                  component="label"
                  variant="outlined"
                  disabled={sdsBusy}
                >
                  {material.sds?.originalName ? 'Choose replacement PDF' : 'Choose SDS PDF'}
                  <input
                    hidden
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(event) => {
                      setSdsFile(event.target.files?.[0] || null)
                      setSdsError('')
                    }}
                  />
                </Button>

                {sdsFile && (
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    alignItems={{ sm: 'center' }}
                    sx={{ mt: 1 }}
                  >
                    <Typography variant="body2">
                      Selected: {sdsFile.name}
                    </Typography>
                    <Button
                      size="small"
                      onClick={handleSdsUpload}
                      disabled={sdsBusy}
                    >
                      {sdsBusy ? 'Uploading...' : 'Upload SDS'}
                    </Button>
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => setSdsFile(null)}
                      disabled={sdsBusy}
                    >
                      Clear
                    </Button>
                  </Stack>
                )}
              </Box>

              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ mt: 1 }}
              >
                PDF only. Maximum file size: 10 MB. Uploading a new file replaces the existing SDS.
              </Typography>

              {sdsError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {sdsError}
                </Alert>
              )}
            </Paper>
          )}

          {editError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {editError}
            </Alert>
          )}
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setEditDialog(false)}
            disabled={savingEdit}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleSaveEdit}
            disabled={savingEdit}
          >
            {savingEdit ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dilution Dialog */}
      <Dialog
        open={dilutionDialog}
        onClose={closeDilutionDialog}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Dilute {material.name}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">
              Stock deduction, concentration, new material name
              and diluted stock quantity will be calculated
              automatically.
            </Alert>

            <TextField
              label={`Base Material Quantity (${material.unit})`}
              type="number"
              value={dilutionForm.materialQuantity}
              onChange={(e) =>
                updateDilutionField(
                  'materialQuantity',
                  e.target.value
                )
              }
              fullWidth
              inputProps={{
                min: 0,
                max: currentStock,
                step: 'any',
              }}
              helperText={`Available: ${currentStock} ${material.unit}`}
            />

            <TextField
              select
              label="Select Solvent"
              value={dilutionForm.solventId}
              onChange={(e) =>
                updateDilutionField(
                  'solventId',
                  e.target.value
                )
              }
              fullWidth
            >
              {solventMaterials.map((solvent) => (
                <MenuItem
                  key={solvent._id}
                  value={solvent._id}
                >
                  {solvent.name} — {solvent.currentStock} {solvent.unit}
                </MenuItem>
              ))}
            </TextField>

            {selectedSolvent && (
              <TextField
                label={`Solvent Quantity (${selectedSolvent.unit})`}
                type="number"
                value={dilutionForm.solventQuantity}
                onChange={(e) =>
                  updateDilutionField(
                    'solventQuantity',
                    e.target.value
                  )
                }
                fullWidth
                inputProps={{
                  min: 0,
                  max: Number(selectedSolvent.currentStock || 0),
                  step: 'any',
                }}
                helperText={`Available: ${selectedSolvent.currentStock} ${selectedSolvent.unit}`}
              />
            )}

            {!solventMaterials.length && (
              <Alert severity="warning">
                No materials are currently assigned to the
                Solvent category.
              </Alert>
            )}

            <TextField
              label="Dilution Date"
              type="date"
              value={dilutionForm.date}
              onChange={(e) =>
                updateDilutionField('date', e.target.value)
              }
              fullWidth
              InputLabelProps={{
                shrink: true,
              }}
            />

            <TextField
              label="Odor Description"
              value={dilutionForm.odorDescription}
              onChange={(e) =>
                updateDilutionField(
                  'odorDescription',
                  e.target.value
                )
              }
              fullWidth
              multiline
              minRows={3}
            />

            {dilutionError && (
              <Alert severity="error">
                {dilutionError}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={closeDilutionDialog}
            disabled={savingDilution}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleDilution}
            disabled={
              savingDilution ||
              !solventMaterials.length
            }
          >
            {savingDilution
              ? 'Processing...'
              : 'Create Diluted Material'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
