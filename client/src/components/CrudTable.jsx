
import { Fragment, useEffect, useState } from 'react'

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
  Snackbar,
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
  Search,
  Clear,
} from '@mui/icons-material'

import { useNavigate } from 'react-router-dom'
import api from '../api'

const getTodayDate = () => {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const titleize = (s) =>
  s
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())

const inventoryCategories = [
  'Raw Material',
  'Packaging',
  'Finished Product',
]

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

const wholeNumberPackagingUnits = [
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

const inventoryPackagingFields = [
  'name',
  'code',
  'category',
  'type',
  'supplier',
  'quantity',
  'unit',
  'reorderLevel',
  'costPerUnit',
  'capacity',
  'material',
  'dimensions',
  'color',
  'neckSize',
  'description',
]

const inventoryUnits = [
  'g',
  'kg',
  'ml',
  'L',
  'pcs',
]

const materialUnits = [
  'g',
  'kg',
  'ml',
  'L',
  'pcs',
]

const materialDetailFields = [
  'name',
  'casNumber',
  'category',
  'supplier',
  'unit',
  'currentStock',
  'reorderLevel',
  'costPerGram',
  'ifraLimit',
  'date',
  'fragranceNote',
  'description',
  'odorImpact',
  'odorSubstantivity',
  'recommendedDilution',
  'solubleIn',
  'molecularWeight',
]

const getInventoryStatus = (quantity, reorderLevel) => {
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

const getCategoryId = (category) => {
  if (!category) return ''

  if (typeof category === 'string') {
    return category
  }

  return category._id || ''
}

const getCategoryName = (category) => {
  if (!category) return 'Uncategorized'

  if (typeof category === 'string') {
    return category
  }

  return category.name || 'Uncategorized'
}

const getCategoryColor = (category) => {
  if (!category || typeof category === 'string') {
    return '#E0E0E0'
  }

  return category.color || '#E0E0E0'
}

/*
 * Automatically choose black or white text
 * based on the category background color.
 */
const getContrastTextColor = (hex) => {
  if (!hex) return '#ffffff'

  let color = hex.replace('#', '').trim()

  if (color.length === 3) {
    color = color
      .split('')
      .map((character) => character + character)
      .join('')
  }

  if (!/^[0-9a-fA-F]{6}$/.test(color)) {
    return '#ffffff'
  }

  const r = parseInt(color.slice(0, 2), 16) / 255
  const g = parseInt(color.slice(2, 4), 16) / 255
  const b = parseInt(color.slice(4, 6), 16) / 255

  const toLinear = (value) =>
    value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)

  const R = toLinear(r)
  const G = toLinear(g)
  const B = toLinear(b)

  const luminance =
    0.2126 * R +
    0.7152 * G +
    0.0722 * B

  const whiteContrast =
    1.05 / (luminance + 0.05)

  const blackContrast =
    (luminance + 0.05) / 0.05

  return whiteContrast >= blackContrast
    ? '#ffffff'
    : '#000000'
}

export default function CrudTable({
  endpoint,
  title,
  fields = [],
}) {
  const navigate = useNavigate()

  const [rows, setRows] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [inventorySort, setInventorySort] = useState('category')
  const [open, setOpen] = useState(false)

  const [stockOpen, setStockOpen] = useState(false)
  const [stockItem, setStockItem] = useState(null)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockError, setStockError] = useState('')
  const [savingStock, setSavingStock] = useState(false)

  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({})
  const [error, setError] = useState('')
  const [toast, setToast] = useState({ open: false, message: '' })

  const showErrorToast = (message) => {
    const rawMessage = String(message || 'Something went wrong')
      .replace(/^Material validation failed:\s*/i, '')
      .replace(/^Validation failed:\s*/i, '')

    // Convert Mongoose validation messages into clear, user-friendly errors.
    const friendlyFieldNames = {
      name: 'Material name',
      casNumber: 'CAS number',
      category: 'Category',
      supplier: 'Supplier',
      unit: 'Unit',
      currentStock: 'Current stock',
      reorderLevel: 'Reorder level',
      costPerGram: 'Cost per gram',
      ifraLimit: 'IFRA limit',
      odorImpact: 'Odor Impact',
      odorSubstantivity: 'Odor substantivity',
      recommendedDilution: 'Recommended dilution',
      solubleIn: 'Soluble in',
      molecularWeight: 'Molecular weight',
      date: 'Date',
    }

    const friendlyErrors = rawMessage
      .split(/,\s*(?=[A-Za-z][\w]*:)/)
      .map((part) => {
        const match = part.match(/^([A-Za-z][\w]*):\s*(.*)$/s)
        if (!match) return part.trim()

        const [, field, detail] = match
        const label = friendlyFieldNames[field] || titleize(field)

        if (/Path `[^`]+` is required/i.test(detail)) {
          return `${label} is required.`
        }

        if (/is not a valid enum value/i.test(detail)) {
          if (field === 'odorImpact') {
            return 'Please select High, Medium, or Low for Odor Impact.'
          }
          return `Please select a valid ${label.toLowerCase()}.`
        }

        if (/Cast to Number failed/i.test(detail)) {
          return `${label} must be a valid number.`
        }

        return `${label}: ${detail.replace(/Path `[^`]+` /g, '').trim()}`
      })
      .filter(Boolean)

    setToast({
      open: true,
      message: friendlyErrors.length
        ? friendlyErrors.join('\n')
        : 'Something went wrong. Please check your entries and try again.',
    })
  }

  // Optional SDS PDF selected during material creation.
  const [sdsFile, setSdsFile] = useState(null)

  const [materialCategories, setMaterialCategories] =
    useState([])

  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategoryColor, setNewCategoryColor] =
    useState('#90CAF9')
  const [categoryError, setCategoryError] = useState('')
  const [savingCategory, setSavingCategory] = useState(false)

  const isInventory = endpoint === 'inventory'
  const isMaterials = endpoint === 'materials'

  /*
   * Load material categories.
   */
  const loadMaterialCategories = async () => {
    if (!isMaterials) return

    try {
      const response = await api.get('/material-categories')
      setMaterialCategories(response.data || [])
    } catch (e) {
      console.error(
        'Could not load material categories',
        e
      )
    }
  }

  /*
   * Load records.
   */
  const load = async () => {
    try {
      setError('')

      const response = await api.get('/' + endpoint)

      let data = response.data || []

      /*
       * Sort materials by category, then by name.
       */
      if (isMaterials) {
        data = [...data].sort((a, b) => {
          const categoryA =
            getCategoryName(a.category).toLowerCase()

          const categoryB =
            getCategoryName(b.category).toLowerCase()

          const categoryComparison =
            categoryA.localeCompare(categoryB)

          if (categoryComparison !== 0) {
            return categoryComparison
          }

          return String(a.name || '')
            .toLowerCase()
            .localeCompare(
              String(b.name || '').toLowerCase()
            )
        })
      }

      setRows(data)
    } catch (e) {
      setError(
        e.response?.data?.message ||
          'Could not load records'
      )
    }
  }

  useEffect(() => {
    load()
  }, [endpoint])

  useEffect(() => {
    if (isMaterials) {
      loadMaterialCategories()
    }
  }, [isMaterials])

  /*
   * Search Materials and Inventory locally.
   * Search does not modify the original records.
   */
  const searchableRows = (isMaterials || isInventory)
    ? rows.filter((row) => {
        const query = searchQuery.trim().toLowerCase()

        if (!query) return true

        const searchableValues = [
          row.name,
          row.code,
          row.casNumber,
          row.category,
          getCategoryName(row.category),
          row.supplier,
          row.unit,
          row.status,
          row.description,
          row.type,
        ]

        return searchableValues.some((value) => {
          if (value === undefined || value === null) {
            return false
          }

          const text = typeof value === 'object'
            ? JSON.stringify(value)
            : String(value)

          return text.toLowerCase().includes(query)
        })
      })
    : rows

  /*
   * Inventory sorting is applied after search,
   * so both controls work together.
   */
  const displayedRows = isInventory
    ? [...searchableRows].sort((a, b) => {
        const nameA = String(a.name || '').toLowerCase()
        const nameB = String(b.name || '').toLowerCase()

        const categoryA =
          getCategoryName(a.category).toLowerCase()

        const categoryB =
          getCategoryName(b.category).toLowerCase()

        const quantityA = Number(a.quantity || 0)
        const quantityB = Number(b.quantity || 0)

        const statusOrder = {
          'Out of Stock': 0,
          'Low Stock': 1,
          Available: 2,
        }

        const statusA =
          getInventoryStatus(a.quantity, a.reorderLevel)

        const statusB =
          getInventoryStatus(b.quantity, b.reorderLevel)

        switch (inventorySort) {
          case 'name-asc':
            return nameA.localeCompare(nameB)

          case 'name-desc':
            return nameB.localeCompare(nameA)

          case 'quantity-asc':
            return quantityA - quantityB

          case 'quantity-desc':
            return quantityB - quantityA

          case 'status':
            return (
              statusOrder[statusA] - statusOrder[statusB] ||
              nameA.localeCompare(nameB)
            )

          case 'category':
          default:
            return (
              categoryA.localeCompare(categoryB) ||
              nameA.localeCompare(nameB)
            )
        }
      })
    : searchableRows

  /*
   * Group materials by category for the table.
   * Each category gets its own heading.
   */
  const materialGroups = isMaterials
    ? displayedRows.reduce((groups, row) => {
        const categoryName =
          getCategoryName(row.category)

        const categoryKey =
          getCategoryId(row.category) ||
          categoryName

        let group = groups.find(
          (item) => item.key === categoryKey
        )

        if (!group) {
          group = {
            key: categoryKey,
            name: categoryName,
            color: getCategoryColor(row.category),
            rows: [],
          }

          groups.push(group)
        }

        group.rows.push(row)

        return groups
      }, [])
    : []

  /*
   * Add dialog.
   */
  const openAddDialog = () => {
    setEditing(null)
    setSdsFile(null)

    if (isInventory) {
      setForm({
        name: '',
        code: '',
        category: 'Raw Material',
        quantity: '',
        unit: 'g',
        reorderLevel: '',
        status: 'Out of Stock',
        description: '',

        data: {
          type: 'Bottle',
          supplier: '',
          costPerUnit: '',
          capacity: '',
          material: '',
          dimensions: '',
          color: '',
          neckSize: '',
        },
      })
    } else if (isMaterials) {
      setForm({
        name: '',
        casNumber: '',
        category: materialCategories[0]?._id || '',
        supplier: '',
        unit: 'g',
        currentStock: '',
        reorderLevel: '',
        costPerGram: '',
        ifraLimit: '',
        date: getTodayDate(),
        fragranceNote: '',
        description: '',
        odorImpact: '',
        odorSubstantivity: '',
        recommendedDilution: '',
        solubleIn: '',
        molecularWeight: '',
      })
    } else {
      setForm({})
    }

    setError('')
    setOpen(true)
  }

  /*
   * Edit dialog.
   */
  const openEditDialog = (row) => {
    setEditing(row)
    setSdsFile(null)

    if (isMaterials) {
      setForm({
        ...row,
        category: getCategoryId(row.category),
        date: row.date
          ? String(row.date).slice(0, 10)
          : '',
      })
    } else {
      setForm({ ...row })
    }

    setError('')
    setOpen(true)
  }

  /*
   * Inventory stock dialog.
   */
  const openStockDialog = (row) => {
    setStockItem(row)
    setStockQuantity('')
    setStockError('')
    setStockOpen(true)
  }

  /*
   * Update a form field.
   */
  const handleChange = (key, value) => {
    setForm((previous) => {
      const updated = {
        ...previous,
        [key]: value,
      }

      // Automatically choose a suitable default unit
      // when Inventory category changes.
      if (
        isInventory &&
        key === 'category'
      ) {
        updated.unit =
          value === 'Packaging' ||
          value === 'Finished Product'
            ? 'pcs'
            : 'g'
      }

      // Automatically calculate stock status.
      if (
        isInventory &&
        (
          key === 'quantity' ||
          key === 'reorderLevel'
        )
      ) {
        updated.status = getInventoryStatus(
          key === 'quantity'
            ? value
            : updated.quantity,
          key === 'reorderLevel'
            ? value
            : updated.reorderLevel
        )
      }

      return updated
    })
  }

  /*
   * Save material, inventory, or another record.
   */
  const save = async () => {
    try {
      setError('')

      let dataToSave = { ...form }

      if (isInventory) {
        const quantity = Number(form.quantity || 0)
        const reorderLevel = Number(
          form.reorderLevel || 0
        )

        dataToSave = {
          ...form,
          quantity,
          reorderLevel,
          status: getInventoryStatus(
            quantity,
            reorderLevel
          ),
        }
      }

      if (isMaterials) {
        dataToSave = {
          ...form,

          currentStock: Number(
            form.currentStock || 0
          ),

          reorderLevel: Number(
            form.reorderLevel || 0
          ),

          costPerGram: Number(
            form.costPerGram || 0
          ),

          ifraLimit: Number(
            form.ifraLimit || 0
          ),

          molecularWeight:
            form.molecularWeight === ''
              ? undefined
              : Number(form.molecularWeight),

          category: getCategoryId(form.category),
        }
      }

      if (editing) {
        await api.put(
          `/${endpoint}/${editing._id}`,
          dataToSave
        )
      } else if (isMaterials && sdsFile) {
        /*
         * Material creation with optional SDS PDF.
         *
         * FormData is required for file upload.
         * Do not manually set Content-Type:
         * Axios/browser will add the multipart boundary.
         */
        const payload = new FormData()

        Object.entries(dataToSave).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            payload.append(key, String(value))
          }
        })

        payload.append('sds', sdsFile)

        await api.post('/materials', payload)
      } else {
        await api.post(
          '/' + endpoint,
          dataToSave
        )
      }

      setOpen(false)
      setEditing(null)
      setForm({})
      setSdsFile(null)

      await load()

      if (isMaterials) {
        await loadMaterialCategories()
      }
    } catch (e) {
      showErrorToast(
        e.response?.data?.message ||
          'Save failed'
      )
    }
  }

  /*
   * Add inventory stock.
   */
  const addStock = async () => {
    const quantity = Number(stockQuantity)

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setStockError(
        'Enter a quantity greater than 0'
      )
      return
    }

    try {
      setSavingStock(true)
      setStockError('')

      await api.post(
        `/inventory/${stockItem._id}/stock`,
        { quantity }
      )

      setStockOpen(false)
      setStockItem(null)
      setStockQuantity('')

      await load()
    } catch (e) {
      showErrorToast(
        e.response?.data?.message ||
          'Could not add stock'
      )
    } finally {
      setSavingStock(false)
    }
  }

  /*
   * Delete a record.
   */
  const remove = async (id) => {
    if (!window.confirm('Delete this record?')) {
      return
    }

    try {
      await api.delete(`/${endpoint}/${id}`)
      await load()
    } catch (e) {
      showErrorToast(
        e.response?.data?.message ||
          'Delete failed'
      )
    }
  }

  /*
   * Create a material category.
   */
  const createMaterialCategory = async () => {
    const name = newCategoryName.trim()

    if (!name) {
      setCategoryError('Enter a category name')
      return
    }

    try {
      setSavingCategory(true)
      setCategoryError('')

      const response = await api.post(
        '/material-categories',
        {
          name,
          color: newCategoryColor,
        }
      )

      const newCategory = response.data

      setMaterialCategories((previous) => [
        ...previous,
        newCategory,
      ])

      setForm((previous) => ({
        ...previous,
        category: newCategory._id,
      }))

      setCategoryOpen(false)
      setNewCategoryName('')
      setNewCategoryColor('#90CAF9')
    } catch (e) {
      showErrorToast(
        e.response?.data?.message ||
          'Could not create category'
      )
    } finally {
      setSavingCategory(false)
    }
  }

  /*
   * Main table fields.
   */
  const showFields = fields.length
    ? fields
    : Object.keys(rows[0] || {})
        .filter(
          (key) =>
            ![
              '_id',
              '__v',
              'createdAt',
              'updatedAt',
            ].includes(key)
        )
        .slice(0, 5)

  const formFields = isMaterials
    ? materialDetailFields
    : isInventory && form.category === 'Packaging'
      ? inventoryPackagingFields
      : showFields

  /*
   * Render an individual table cell.
   */
  const renderCell = (row, key) => {
    const value = row[key]

    if (isInventory && key === 'status') {
      const status = getInventoryStatus(
        row.quantity,
        row.reorderLevel
      )

      return (
        <Chip
          label={status}
          color={getStatusColor(status)}
          size="small"
        />
      )
    }

    if (isMaterials && key === 'category') {
      const categoryColor =
        getCategoryColor(value)

      return (
        <Chip
          label={getCategoryName(value)}
          size="small"
          sx={{
            backgroundColor: categoryColor,
            color: getContrastTextColor(categoryColor),
            fontWeight: 600,
          }}
        />
      )
    }

    if (
      value === undefined ||
      value === null ||
      value === ''
    ) {
      return '—'
    }

    if (typeof value === 'object') {
      return JSON.stringify(value)
    }

    return String(value)
  }

  /*
   * Inventory form fields.
   */
  const renderInventoryField = (key) => {
    if (key === 'category') {
      return (
        <TextField
          key={key}
          select
          label="Category"
          value={form[key] ?? 'Raw Material'}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
        >
          {inventoryCategories.map((category) => (
            <MenuItem
              key={category}
              value={category}
            >
              {category}
            </MenuItem>
          ))}
        </TextField>
      )
    }

    if (key === 'unit') {
      return (
        <TextField
          key={key}
          select
          label="Unit"
          value={form[key] ?? 'g'}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
        >
          {inventoryUnits.map((unit) => (
            <MenuItem key={unit} value={unit}>
              {unit}
            </MenuItem>
          ))}
        </TextField>
      )
    }

    if (
      key === 'quantity' ||
      key === 'reorderLevel'
    ) {
      return (
        <TextField
          key={key}
          type="number"
          label={titleize(key)}
          value={form[key] ?? ''}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
          inputProps={{
            min: 0,
            step: 'any',
          }}
        />
      )
    }

    if (key === 'status') {
      const status = getInventoryStatus(
        form.quantity,
        form.reorderLevel
      )

      return (
        <Box key={key}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 0.75 }}
          >
            Stock Status
          </Typography>

          <Chip
            label={status}
            color={getStatusColor(status)}
          />
        </Box>
      )
    }

    return (
      <TextField
        key={key}
        label={titleize(key)}
        value={form[key] ?? ''}
        onChange={(e) =>
          handleChange(key, e.target.value)
        }
        fullWidth
        multiline={[
          'description',
          'notes',
          'observations',
          'process',
        ].includes(key)}
      />
    )
  }

  /*
   * Material form fields.
   */
  const renderMaterialField = (key) => {
    if (key === 'category') {
      return (
        <Box key={key}>
          <TextField
            select
            label="Category"
            value={getCategoryId(form.category)}
            onChange={(e) => {
              if (e.target.value === '__new__') {
                setCategoryError('')
                setNewCategoryName('')
                setNewCategoryColor('#90CAF9')
                setCategoryOpen(true)
                return
              }

              handleChange('category', e.target.value)
            }}
            fullWidth
          >
            {materialCategories.map((category) => (
              <MenuItem
                key={category._id}
                value={category._id}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                >
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: category.color,
                      border: '1px solid rgba(0,0,0,0.15)',
                    }}
                  />

                  <span>{category.name}</span>
                </Stack>
              </MenuItem>
            ))}

            <MenuItem value="__new__">
              <b>+ Create New Category</b>
            </MenuItem>
          </TextField>

          {!materialCategories.length && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 1 }}
            >
              No categories yet. Create your first category.
            </Typography>
          )}
        </Box>
      )
    }

    if (key === 'unit') {
      return (
        <TextField
          key={key}
          select
          label="Unit"
          value={form[key] || 'g'}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
        >
          {materialUnits.map((unit) => (
            <MenuItem key={unit} value={unit}>
              {unit}
            </MenuItem>
          ))}
        </TextField>
      )
    }

    if (
      [
        'currentStock',
        'reorderLevel',
        'costPerGram',
        'ifraLimit',
        'molecularWeight',
      ].includes(key)
    ) {
      return (
        <TextField
          key={key}
          type="number"
          label={titleize(key)}
          value={form[key] ?? ''}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
          inputProps={{
            min: 0,
            step: 'any',
          }}
        />
      )
    }

    if (key === 'date') {
      return (
        <TextField
          key={key}
          type="date"
          label="Date"
          value={form[key] || ''}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
          InputLabelProps={{
            shrink: true,
          }}
          sx={{
            '& input::-webkit-calendar-picker-indicator': {
              filter: 'invert(1)',
              opacity: 1,
              cursor: 'pointer',
            },
          }}
        />
      )
    }

    if (key === 'odorImpact') {
      return (
        <TextField
          key={key}
          select
          label="Odor Impact"
          value={form[key] || ''}
          onChange={(e) =>
            handleChange(key, e.target.value)
          }
          fullWidth
        >
          <MenuItem value="">None</MenuItem>
          <MenuItem value="High">High</MenuItem>
          <MenuItem value="Medium">Medium</MenuItem>
          <MenuItem value="Low">Low</MenuItem>
        </TextField>
      )
    }

    return (
      <TextField
        key={key}
        label={titleize(key)}
        value={form[key] ?? ''}
        onChange={(e) =>
          handleChange(key, e.target.value)
        }
        fullWidth
        multiline={[
          'description',
          'fragranceNote',
          'odorSubstantivity',
          'recommendedDilution',
          'solubleIn',
        ].includes(key)}
      />
    )
  }

  const currentInventoryStatus = isInventory
    ? getInventoryStatus(
        form.quantity,
        form.reorderLevel
      )
    : null

  /*
   * Render one material/inventory/record row.
   * This keeps the same actions across all rows.
   */
  const renderDataRow = (row) => {
    return (
      <TableRow
        key={row._id}
        hover
      >
        {showFields.map((key) => {
          const clickable =
            (isInventory || isMaterials) &&
            key === 'name'

          return (
            <TableCell
              key={key}
              sx={{
                cursor: clickable ? 'pointer' : 'default',
                fontWeight: clickable ? 600 : undefined,
              }}
              onClick={
                clickable
                  ? () =>
                      navigate(`/${endpoint}/${row._id}`)
                  : undefined
              }
            >
              {renderCell(row, key)}
            </TableCell>
          )
        })}

        <TableCell
          align="right"
          sx={{ whiteSpace: 'nowrap' }}
        >
          {isInventory && (
            <>
              <IconButton
                title="View details"
                onClick={() =>
                  navigate(`/inventory/${row._id}`)
                }
              >
                <Visibility />
              </IconButton>

              <IconButton
                title="Add stock"
                onClick={() => openStockDialog(row)}
              >
                <AddCircleOutline />
              </IconButton>
            </>
          )}

          {isMaterials && (
            <IconButton
              title="View details"
              onClick={() =>
                navigate(`/materials/${row._id}`)
              }
            >
              <Visibility />
            </IconButton>
          )}

          {!isMaterials && (
            <>
              <IconButton
                title="Edit"
                onClick={() => openEditDialog(row)}
              >
                <Edit />
              </IconButton>

              <IconButton
                title="Delete"
                onClick={() => remove(row._id)}
              >
                <Delete />
              </IconButton>
            </>
          )}
        </TableCell>
      </TableRow>
    )
  }

  return (
    <Box>
      {/* Page header */}

      <Stack
        direction={{
          xs: 'column',
          sm: 'row',
        }}
        justifyContent="space-between"
        alignItems={{
          sm: 'center',
        }}
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h4">
            {title}
          </Typography>

          <Typography color="text.secondary">
            {displayedRows.length} of {rows.length} records
          </Typography>
        </Box>

        <Button
          startIcon={<Add />}
          variant="contained"
          onClick={openAddDialog}
        >
          Add{' '}
          {isMaterials
            ? 'Material'
            : title.replace(/s$/, '')}
        </Button>
      </Stack>

      {/* Search and sorting */}

      {(isMaterials || isInventory) && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ mb: 2 }}
          alignItems={{ sm: 'center' }}
        >
          <TextField
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isMaterials
                ? 'Search materials...'
                : 'Search inventory...'
            }
            size="small"
            fullWidth
            sx={{ maxWidth: isInventory ? 520 : 620 }}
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
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                >
                  <Clear fontSize="small" />
                </IconButton>
              ) : null,
            }}
          />

          {isInventory && (
            <TextField
              select
              size="small"
              label="Sort by"
              value={inventorySort}
              onChange={(e) =>
                setInventorySort(e.target.value)
              }
              sx={{ minWidth: 210 }}
            >
              <MenuItem value="category">
                Category
              </MenuItem>

              <MenuItem value="name-asc">
                Name: A–Z
              </MenuItem>

              <MenuItem value="name-desc">
                Name: Z–A
              </MenuItem>

              <MenuItem value="quantity-asc">
                Quantity: Low to High
              </MenuItem>

              <MenuItem value="quantity-desc">
                Quantity: High to Low
              </MenuItem>

              <MenuItem value="status">
                Stock Status
              </MenuItem>
            </TextField>
          )}
        </Stack>
      )}

      {error && (
        <Alert sx={{ mb: 2 }} severity="error">
          {error}
        </Alert>
      )}

      {/* Main table */}

      <Paper sx={{ overflow: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {showFields.map((field) => (
                <TableCell key={field}>
                  <b>{titleize(field)}</b>
                </TableCell>
              ))}

              <TableCell align="right">
                <b>Actions</b>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {/*
             * MATERIALS:
             * Render a category heading first, then all
             * materials belonging to that category.
             */}
            {isMaterials &&
              materialGroups.map((group) => {
                const headingTextColor =
                  getContrastTextColor(group.color)

                return (
                  <Fragment key={`group-${group.key}`}>
                    <TableRow
                      sx={{
                        backgroundColor: group.color,

                        '& .MuiTableCell-root': {
                          color: headingTextColor,
                          backgroundColor: group.color,
                          borderTop:
                            '2px solid rgba(0,0,0,0.25)',
                          borderBottom:
                            '1px solid rgba(0,0,0,0.2)',
                          py: 1.5,
                        },
                      }}
                    >
                      <TableCell
                        colSpan={showFields.length + 1}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={2}
                        >
                          <Typography
                            variant="subtitle1"
                            component="span"
                            sx={{
                              color: headingTextColor,
                              fontWeight: 800,
                              letterSpacing: 0.3,
                            }}
                          >
                            {group.name}
                          </Typography>

                          <Typography
                            variant="body2"
                            component="span"
                            sx={{
                              color: headingTextColor,
                              fontWeight: 600,
                              opacity: 0.85,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {group.rows.length}{' '}
                            {group.rows.length === 1
                              ? 'material'
                              : 'materials'}
                          </Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>

                    {group.rows.map((row) =>
                      renderDataRow(row)
                    )}
                  </Fragment>
                )
              })}

            {/*
             * OTHER MODULES:
             * Keep the regular table layout.
             */}
            {!isMaterials &&
              displayedRows.map((row) =>
                renderDataRow(row)
              )}

            {!displayedRows.length && (
              <TableRow>
                <TableCell
                  colSpan={showFields.length + 1}
                  align="center"
                  sx={{ py: 6 }}
                >
                  {rows.length
                    ? 'No matching records found.'
                    : 'No records yet. Add your first record.'}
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
        maxWidth={isMaterials ? 'md' : 'sm'}
      >
        <DialogTitle>
          {editing ? 'Edit' : 'Add'}{' '}
          {isMaterials
            ? 'Material'
            : title.replace(/s$/, '')}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {formFields.map((key) =>
              isInventory
                ? renderInventoryField(key)
                : isMaterials
                  ? renderMaterialField(key)
                  : (
                      <TextField
                        key={key}
                        label={titleize(key)}
                        value={form[key] ?? ''}
                        onChange={(e) =>
                          handleChange(
                            key,
                            e.target.value
                          )
                        }
                        fullWidth
                        multiline={[
                          'description',
                          'notes',
                          'observations',
                          'process',
                        ].includes(key)}
                      />
                    )
            )}

            {/* Optional SDS upload — only for new materials */}

            {isMaterials && !editing && (
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ mb: 1 }}
                >
                  Safety Data Sheet (SDS) — Optional
                </Typography>

                <Button
                  component="label"
                  variant="outlined"
                  fullWidth
                >
                  {sdsFile
                    ? 'Change selected PDF'
                    : 'Choose SDS PDF'}

                  <input
                    hidden
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => {
                      const file =
                        e.target.files?.[0] || null

                      if (
                        file &&
                        file.size > 10 * 1024 * 1024
                      ) {
                        setError(
                          'SDS PDF must be 10 MB or smaller.'
                        )
                        setSdsFile(null)
                      } else if (
                        file &&
                        !file.name.toLowerCase().endsWith('.pdf')
                      ) {
                        setError(
                          'Only PDF files are allowed for SDS.'
                        )
                        setSdsFile(null)
                      } else {
                        setError('')
                        setSdsFile(file)
                      }

                      e.target.value = ''
                    }}
                  />
                </Button>

                {sdsFile && (
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    sx={{ mt: 1 }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {sdsFile.name} (
                      {(sdsFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </Typography>

                    <Button
                      size="small"
                      color="error"
                      onClick={() => setSdsFile(null)}
                    >
                      Remove
                    </Button>
                  </Stack>
                )}

                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ mt: 0.75 }}
                >
                  PDF only. Maximum file size: 10 MB.
                  SDS is not added when creating a diluted material.
                </Typography>
              </Box>
            )}

            {isInventory &&
              currentInventoryStatus === 'Low Stock' && (
                <Alert severity="warning">
                  Low stock: this quantity is at or below
                  the reorder level.
                </Alert>
              )}

            {isInventory &&
              currentInventoryStatus === 'Out of Stock' && (
                <Alert severity="error">
                  This item is out of stock. It will not
                  be available for production.
                </Alert>
              )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => {
              setOpen(false)
              setSdsFile(null)
            }}
          >
            Cancel
          </Button>

          <Button variant="contained" onClick={save}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create Material Category Dialog */}

      <Dialog
        open={categoryOpen}
        onClose={() =>
          !savingCategory && setCategoryOpen(false)
        }
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Create New Category
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Category Name"
              value={newCategoryName}
              onChange={(e) =>
                setNewCategoryName(e.target.value)
              }
              fullWidth
              autoFocus
            />

            <Box>
              <Typography
                variant="body2"
                sx={{ mb: 1 }}
              >
                Category Color
              </Typography>

              <Stack
                direction="row"
                spacing={2}
                alignItems="center"
              >
                <input
                  type="color"
                  value={newCategoryColor}
                  onChange={(e) =>
                    setNewCategoryColor(e.target.value)
                  }
                  style={{
                    width: 60,
                    height: 40,
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                />

                <Box
                  sx={{
                    width: 100,
                    height: 40,
                    borderRadius: 1,
                    backgroundColor: newCategoryColor,
                    border:
                      '1px solid rgba(0,0,0,0.15)',
                  }}
                />

                <Typography>
                  {newCategoryColor}
                </Typography>
              </Stack>
            </Box>

            {categoryError && (
              <Alert severity="error">
                {categoryError}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setCategoryOpen(false)}
            disabled={savingCategory}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={createMaterialCategory}
            disabled={savingCategory}
          >
            {savingCategory
              ? 'Creating...'
              : 'Create Category'}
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
          Add Stock
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {stockItem && (
              <>
                <Typography variant="h6">
                  {stockItem.name}
                </Typography>

                <Typography color="text.secondary">
                  Current stock:{' '}
                  {Number(stockItem.quantity || 0)}{' '}
                  {stockItem.unit || 'g'}
                </Typography>

                <TextField
                  label={`Quantity to Add (${
                    stockItem.unit || 'g'
                  })`}
                  type="number"
                  value={stockQuantity}
                  onChange={(e) =>
                    setStockQuantity(e.target.value)
                  }
                  fullWidth
                  autoFocus
                  inputProps={{
                    min: 0,
                    step: 'any',
                  }}
                />

                {stockQuantity !== '' &&
                  Number(stockQuantity) > 0 && (
                    <Alert severity="info">
                      New stock:{' '}
                      {Number(stockItem.quantity || 0) +
                        Number(stockQuantity)}{' '}
                      {stockItem.unit || 'g'}
                    </Alert>
                  )}
              </>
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

      <Snackbar
        open={toast.open}
        autoHideDuration={6000}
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
          severity="error"
          variant="filled"
          onClose={() =>
            setToast((previous) => ({
              ...previous,
              open: false,
            }))
          }
          sx={{
            width: '100%',
            maxWidth: 760,
            whiteSpace: 'pre-line',
            textAlign: 'left',
            alignItems: 'flex-start',
            '& .MuiAlert-message': {
              whiteSpace: 'pre-line',
              overflowWrap: 'anywhere',
            },
          }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
