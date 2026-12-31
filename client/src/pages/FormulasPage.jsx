
import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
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

import {
  Add,
  Visibility,
  Search,
  Clear,
} from '@mui/icons-material'

import { useNavigate } from 'react-router-dom'
import api from '../api'
import FormulaEditorDialog from '../components/FormulaEditorDialog'

const getCurrentIngredients = (formula) =>
  formula.currentIngredients ||
  formula.versions?.find(
    (item) => item.version === formula.currentVersion
  )?.ingredients ||
  formula.versions?.[formula.versions.length - 1]?.ingredients ||
  []

export default function FormulasPage() {
  const navigate = useNavigate()

  const [formulas, setFormulas] = useState([])
  const [materials, setMaterials] = useState([])
  const [accords, setAccords] = useState([])

  const [searchQuery, setSearchQuery] = useState('')

  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      setError('')

      const [
        formulaResponse,
        materialResponse,
        accordResponse,
      ] = await Promise.all([
        api.get('/formulas'),
        api.get('/materials'),
        api.get('/accords'),
      ])

      setFormulas(
        Array.isArray(formulaResponse.data)
          ? formulaResponse.data
          : []
      )

      setMaterials(
        Array.isArray(materialResponse.data)
          ? materialResponse.data
          : []
      )

      setAccords(
        Array.isArray(accordResponse.data)
          ? accordResponse.data
          : []
      )
    } catch (e) {
      setError(
        e.response?.data?.message ||
          'Could not load Formulas, Materials and Accords'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Search by formula name, code, product, status,
  // Material name, or Accord name.
  const filteredFormulas = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) return formulas

    return formulas.filter((formula) => {
      const ingredients = getCurrentIngredients(formula)

      const ingredientNames = ingredients.map((ingredient) => {
        const sourceType = String(
          ingredient.sourceType ||
            (ingredient.accordId ? 'Accord' : 'Material')
        ).toLowerCase()

        const sourceId =
          ingredient.sourceId ||
          ingredient.materialId ||
          ingredient.accordId

        const populatedSource =
          ingredient.source ||
          ingredient.material ||
          ingredient.accord ||
          null

        if (
          populatedSource &&
          typeof populatedSource === 'object'
        ) {
          return populatedSource.name || ''
        }

        if (sourceType === 'accord') {
          const accord = accords.find(
            (item) =>
              String(item._id) === String(sourceId)
          )

          return accord?.name || ''
        }

        const material = materials.find(
          (item) =>
            String(item._id) === String(sourceId)
        )

        return material?.name || ''
      })

      const searchableText = [
        formula.name,
        formula.code,
        formula.product,
        formula.status,
        ...ingredientNames,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchableText.includes(query)
    })
  }, [
    formulas,
    materials,
    accords,
    searchQuery,
  ])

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
            Formulas
          </Typography>

          <Typography color="text.secondary">
            Build fragrance formulas using individual Materials
            and existing Accords.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setOpen(true)}
        >
          Create Formula
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Formula Search */}
      <TextField
        value={searchQuery}
        onChange={(event) =>
          setSearchQuery(event.target.value)
        }
        placeholder="Search formulas, products, materials..."
        size="small"
        fullWidth
        sx={{
          mb: 2,
          maxWidth: 520,
        }}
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
                <b>Formula</b>
              </TableCell>

              <TableCell>
                <b>Code</b>
              </TableCell>

              <TableCell>
                <b>Product</b>
              </TableCell>

              <TableCell>
                <b>Ingredients</b>
              </TableCell>

              <TableCell>
                <b>Version</b>
              </TableCell>

              <TableCell>
                <b>Status</b>
              </TableCell>

              <TableCell align="right">
                <b>Details</b>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {filteredFormulas.map((formula) => (
              <TableRow
                key={formula._id}
                hover
              >
                <TableCell>
                  <Typography
                    fontWeight={700}
                    sx={{ cursor: 'pointer' }}
                    onClick={() =>
                      navigate(`/formulas/${formula._id}`)
                    }
                  >
                    {formula.name}
                  </Typography>
                </TableCell>

                <TableCell>
                  {formula.code || '—'}
                </TableCell>

                <TableCell>
                  {formula.product || '—'}
                </TableCell>

                <TableCell>
                  {getCurrentIngredients(formula).length}
                </TableCell>

                <TableCell>
                  v{formula.currentVersion || 1}
                </TableCell>

                <TableCell>
                  <Chip
                    size="small"
                    label={formula.status || 'active'}
                    color={
                      formula.status === 'archived'
                        ? 'default'
                        : 'success'
                    }
                  />
                </TableCell>

                <TableCell align="right">
                  <Button
                    size="small"
                    startIcon={<Visibility />}
                    onClick={() =>
                      navigate(`/formulas/${formula._id}`)
                    }
                  >
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}

            {!loading && filteredFormulas.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  align="center"
                  sx={{ py: 6 }}
                >
                  <Typography color="text.secondary">
                    {formulas.length === 0
                      ? 'No formulas created yet.'
                      : 'No matching formulas found.'}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                  >
                    {formulas.length === 0
                      ? 'Create your first formula using Materials and Accords.'
                      : 'Try another formula, product, or ingredient name.'}
                  </Typography>
                </TableCell>
              </TableRow>
            )}

            {loading && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  align="center"
                >
                  Loading formulas...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <FormulaEditorDialog
        open={open}
        onClose={() => setOpen(false)}
        materials={materials}
        accords={accords}
        onSaved={async (name) => {
          setToast(
            `Formula "${name}" created successfully`
          )

          await load()
        }}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast('')}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'center',
        }}
      >
        <Alert
          severity="success"
          onClose={() => setToast('')}
          sx={{ width: '100%' }}
        >
          {toast}
        </Alert>
      </Snackbar>
    </Box>
  )
}
