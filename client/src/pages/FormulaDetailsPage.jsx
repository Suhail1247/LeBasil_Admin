
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { ArrowBack, Delete, Edit, Search, Visibility } from '@mui/icons-material'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api'
import FormulaEditorDialog from '../components/FormulaEditorDialog'

const formatNumber = (value) =>
  value == null ? '—' : Number(value).toFixed(2).replace(/\.00$/, '')

const getCurrentVersion = (formula) => {
  if (!formula?.versions?.length) return null

  return (
    formula.versions.find(
      (item) => item.version === formula.currentVersion
    ) || formula.versions[formula.versions.length - 1]
  )
}

const getVersionName = (version) =>
  version?.versionName?.trim() || `Version ${version?.version || 1}`

const getSourceName = (item) => {
  if (item.sourceType === 'Accord' || item.accordId) {
    return item.accordId?.name || item.materialName || 'Accord'
  }

  return item.materialId?.name || item.materialName || 'Material'
}

const getSimilarityColor = (score) => {
  if (score >= 80) return 'success'
  if (score >= 50) return 'warning'
  return 'default'
}

const getIngredientSourceType = (item) =>
  item.sourceType || (item.accordId ? 'Accord' : 'Material')

const getIngredientKey = (item) => {
  const sourceType = getIngredientSourceType(item)
  const source = sourceType === 'Accord'
    ? item.accordId
    : item.materialId
  const sourceId = source?._id || source || item.accordId?._id || item.materialId?._id

  if (sourceId) return `${sourceType}:${String(sourceId)}`

  return `${sourceType}:${getSourceName(item).trim().toLowerCase()}`
}

const getFormulaList = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.formulas)) return data.formulas
  if (Array.isArray(data?.data)) return data.data
  return []
}

export default function FormulaDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [formula, setFormula] = useState(null)
  const [materials, setMaterials] = useState([])
  const [accords, setAccords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  const [formulaOptions, setFormulaOptions] = useState([])
  const [compareFormula1, setCompareFormula1] = useState('')
  const [compareFormula2, setCompareFormula2] = useState('')
  const [manualComparison, setManualComparison] = useState(null)
  const [compareLoading, setCompareLoading] = useState(false)
  const [compareError, setCompareError] = useState('')

  const [similarMatches, setSimilarMatches] = useState([])
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState('')
  const [similarSearched, setSimilarSearched] = useState(false)

  // Prevent old API responses from updating a newly opened Formula.
  const loadRequestId = useRef(0)
  const similarRequestId = useRef(0)

  // Reset similarity state whenever the Formula changes.
  const resetSimilarState = () => {
    similarRequestId.current += 1
    setSimilarMatches([])
    setSimilarLoading(false)
    setSimilarError('')
    setSimilarSearched(false)
  }

  // ----------------------------------------------------
  // LOAD FORMULA
  // ----------------------------------------------------

  const load = async (formulaId = id) => {
    const requestId = ++loadRequestId.current

    try {
      setLoading(true)
      setError('')
      setFormula(null)

      // Clear previous Formula comparison results.
      resetSimilarState()

      const [
        formulaResponse,
        materialResponse,
        accordResponse,
        formulasResponse,
      ] = await Promise.all([
        api.get(`/formulas/${formulaId}`),
        api.get('/materials'),
        api.get('/accords'),
        api.get('/formulas'),
      ])

      // Ignore responses belonging to an older Formula.
      if (requestId !== loadRequestId.current) return

      setFormula(formulaResponse.data)
      const listedFormulas = getFormulaList(formulasResponse.data)
      setFormulaOptions(listedFormulas)
      setCompareFormula1(String(formulaResponse.data?._id || formulaId))
      setCompareFormula2('')
      setManualComparison(null)
      setCompareError('')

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
      if (requestId !== loadRequestId.current) return

      setError(
        e.response?.data?.message || 'Could not load Formula'
      )
    } finally {
      if (requestId === loadRequestId.current) {
        setLoading(false)
      }
    }
  }

  // Reload whenever the URL Formula ID changes.
  useEffect(() => {
    load(id)

    return () => {
      // Invalidate pending requests when navigating away.
      loadRequestId.current += 1
      similarRequestId.current += 1
    }
  }, [id])

  const current = useMemo(
    () => getCurrentVersion(formula),
    [formula]
  )

  const currentIngredients =
    current?.ingredients || formula?.currentIngredients || []

  // ----------------------------------------------------
  // MANUAL FORMULA COMPARISON
  // ----------------------------------------------------

  const compareSelectedFormulas = async () => {
    if (!compareFormula1 || !compareFormula2) {
      setCompareError('Select two formulas to compare.')
      return
    }

    if (String(compareFormula1) === String(compareFormula2)) {
      setCompareError('Please select two different formulas.')
      return
    }

    try {
      setCompareLoading(true)
      setCompareError('')
      setManualComparison(null)

      // Fetch both detail records so the comparison uses each saved current version.
      const [firstResponse, secondResponse] = await Promise.all([
        api.get(`/formulas/${compareFormula1}`),
        api.get(`/formulas/${compareFormula2}`),
      ])

      const firstFormula = firstResponse.data
      const secondFormula = secondResponse.data
      const firstVersion = getCurrentVersion(firstFormula)
      const secondVersion = getCurrentVersion(secondFormula)
      const firstIngredients = firstVersion?.ingredients || firstFormula?.currentIngredients || []
      const secondIngredients = secondVersion?.ingredients || secondFormula?.currentIngredients || []

      const combined = new Map()
      firstIngredients.forEach((item) => {
        combined.set(getIngredientKey(item), {
          key: getIngredientKey(item),
          name: getSourceName(item),
          first: item,
          second: null,
        })
      })
      secondIngredients.forEach((item) => {
        const key = getIngredientKey(item)
        const existing = combined.get(key)
        if (existing) existing.second = item
        else combined.set(key, {
          key,
          name: getSourceName(item),
          first: null,
          second: item,
        })
      })

      setManualComparison({
        firstName: firstFormula.name || 'Formula 1',
        secondName: secondFormula.name || 'Formula 2',
        firstVersion: getVersionName(firstVersion),
        secondVersion: getVersionName(secondVersion),
        rows: [...combined.values()],
      })
    } catch (e) {
      setCompareError(
        e.response?.data?.message || 'Could not compare the selected formulas.'
      )
    } finally {
      setCompareLoading(false)
    }
  }

  // ----------------------------------------------------
  // FIND SIMILAR FORMULAS
  // ----------------------------------------------------

  const findSimilarFormulas = async () => {
    const formulaId = id
    const requestId = ++similarRequestId.current

    try {
      setSimilarLoading(true)
      setSimilarError('')
      setSimilarSearched(true)
      setSimilarMatches([])

      const response = await api.get(
        `/formulas/${formulaId}/similar`
      )

      // Do not display results from a previously opened Formula.
      if (
        requestId !== similarRequestId.current ||
        formulaId !== id
      ) {
        return
      }

      const matches = Array.isArray(response.data?.matches)
        ? response.data.matches
        : []

      // Extra protection: never show the current Formula itself.
      setSimilarMatches(
        matches.filter(
          (match) =>
            String(match.formulaId) !== String(formulaId)
        )
      )
    } catch (e) {
      if (
        requestId !== similarRequestId.current ||
        formulaId !== id
      ) {
        return
      }

      setSimilarError(
        e.response?.data?.message ||
        'Could not compare similar formulas'
      )
    } finally {
      if (requestId === similarRequestId.current) {
        setSimilarLoading(false)
      }
    }
  }

  // ----------------------------------------------------
  // DELETE FORMULA
  // ----------------------------------------------------

  const handleDelete = async () => {
    try {
      setDeleting(true)

      await api.delete(`/formulas/${id}`)

      navigate('/formulas', { replace: true })
    } catch (e) {
      setToast({
        severity: 'error',
        message:
          e.response?.data?.message ||
          'Could not delete Formula',
      })

      setDeleteOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  // ----------------------------------------------------
  // COMPARISON TABLE
  // ----------------------------------------------------

  const renderSharedIngredients = (ingredients, title) => (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        {title}
      </Typography>

      {ingredients?.length > 0 ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Ingredient</TableCell>
              <TableCell align="right">Current Qty</TableCell>
              <TableCell align="right">Matching Qty</TableCell>
              <TableCell align="right">Current %</TableCell>
              <TableCell align="right">Matching %</TableCell>
              <TableCell align="right">Difference</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {ingredients.map((ingredient, index) => (
              <TableRow key={`${ingredient.name}-${index}`}>
                <TableCell>{ingredient.name}</TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.currentQuantity)}{' '}
                  {ingredient.currentUnit || ''}
                </TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.candidateQuantity)}{' '}
                  {ingredient.candidateUnit || ''}
                </TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.currentPercent)}%
                </TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.candidatePercent)}%
                </TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.difference)}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No shared ingredients.
        </Typography>
      )}
    </Box>
  )

  const renderUniqueIngredients = (ingredients, title) => (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography
        variant="subtitle2"
        color="text.secondary"
        sx={{ mb: 1 }}
      >
        {title}
      </Typography>

      {ingredients?.length > 0 ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Ingredient</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell align="right">Percentage</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {ingredients.map((ingredient, index) => (
              <TableRow key={`${ingredient.name}-${index}`}>
                <TableCell>{ingredient.name}</TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.quantity)}{' '}
                  {ingredient.unit || ''}
                </TableCell>

                <TableCell align="right">
                  {formatNumber(ingredient.percentage)}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Typography variant="body2" color="text.secondary">
          None
        </Typography>
      )}
    </Box>
  )

  // ----------------------------------------------------
  // LOADING / ERROR STATES
  // ----------------------------------------------------

  if (loading) {
    return <Typography>Loading Formula...</Typography>
  }

  if (error || !formula) {
    return (
      <Alert severity="error">
        {error || 'Formula not found'}
      </Alert>
    )
  }

  const currentVersionName = getVersionName(current)

  // ----------------------------------------------------
  // PAGE UI
  // ----------------------------------------------------

  return (
    <Box>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate('/formulas')}
        sx={{ mb: 2 }}
      >
        Back to Formulas
      </Button>

      {/* FORMULA HEADER */}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={800}>
            {formula.name}
          </Typography>

          <Typography color="text.secondary">
            {formula.code || 'No code'}
            {formula.product ? ` • ${formula.product}` : ''}
            {' • '}
            {currentVersionName}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Chip
            label={formula.status || 'active'}
            color={
              formula.status === 'archived'
                ? 'default'
                : 'success'
            }
          />

          <Button
            variant="outlined"
            startIcon={<Edit />}
            onClick={() => setEditOpen(true)}
          >
            Edit / New Version
          </Button>

          <Button
            variant="outlined"
            color="error"
            startIcon={<Delete />}
            onClick={() => setDeleteOpen(true)}
          >
            Delete
          </Button>
        </Stack>
      </Stack>

      {/* CURRENT FORMULA */}

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Current Formula — {currentVersionName}
        </Typography>

        {current?.changeNotes && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography fontWeight={700} variant="subtitle2">
              Version Change Notes
            </Typography>

            <Typography sx={{ whiteSpace: 'pre-wrap' }}>
              {current.changeNotes}
            </Typography>
          </Alert>
        )}

        <Table>
          <TableHead>
            <TableRow>
              <TableCell><b>Ingredient</b></TableCell>
              <TableCell><b>Source</b></TableCell>
              <TableCell align="right"><b>Quantity</b></TableCell>
              <TableCell align="right"><b>Relative %</b></TableCell>
              <TableCell align="right"><b>Absolute %</b></TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {currentIngredients.map((item, index) => (
              <TableRow key={`${item.sourceType}-${index}`}>
                <TableCell>{getSourceName(item)}</TableCell>

                <TableCell>
                  {getIngredientSourceType(item)}
                </TableCell>

                <TableCell align="right">
                  {formatNumber(item.quantity)} {item.unit || 'g'}
                </TableCell>

                <TableCell align="right">
                  {formatNumber(
                    item.relativePercent ?? item.percentage
                  )}%
                </TableCell>

                <TableCell align="right">
                  {formatNumber(
                    item.absolutePercent ?? item.percentage
                  )}%
                </TableCell>
              </TableRow>
            ))}

            {currentIngredients.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  No ingredients saved in this version.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* PREPARATION PROCESS */}

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Preparation Process
        </Typography>

        <Typography sx={{ whiteSpace: 'pre-wrap' }}>
          {current?.process || '—'}
        </Typography>

        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <Typography color="text.secondary">
            Yield target:
          </Typography>

          <Typography>
            {current?.yieldTarget ?? '—'}{' '}
            {current?.yieldTarget != null
              ? current?.yieldUnit || 'g'
              : ''}
          </Typography>
        </Stack>

        {formula.notes && (
          <>
            <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>
              Notes
            </Typography>

            <Typography sx={{ whiteSpace: 'pre-wrap' }}>
              {formula.notes}
            </Typography>
          </>
        )}
      </Paper>

      {/* MANUAL FORMULA COMPARISON */}

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Compare Formulas
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Compare the absolute percentage of every ingredient in two formulas.
        </Typography>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ md: 'center' }}
        >
          <FormControl fullWidth size="small">
            <InputLabel id="compare-formula-one-label">Formula 1</InputLabel>
            <Select
              labelId="compare-formula-one-label"
              value={compareFormula1}
              label="Formula 1"
              onChange={(event) => {
                setCompareFormula1(event.target.value)
                setManualComparison(null)
                setCompareError('')
              }}
            >
              {formulaOptions.map((option) => (
                <MenuItem key={option._id} value={String(option._id)}>
                  {option.name} {option.code ? `(${option.code})` : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth size="small">
            <InputLabel id="compare-formula-two-label">Formula 2</InputLabel>
            <Select
              labelId="compare-formula-two-label"
              value={compareFormula2}
              label="Formula 2"
              onChange={(event) => {
                setCompareFormula2(event.target.value)
                setManualComparison(null)
                setCompareError('')
              }}
            >
              <MenuItem value=""><em>Select a formula</em></MenuItem>
              {formulaOptions.map((option) => (
                <MenuItem key={option._id} value={String(option._id)}>
                  {option.name} {option.code ? `(${option.code})` : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            variant="contained"
            onClick={compareSelectedFormulas}
            disabled={compareLoading || !compareFormula1 || !compareFormula2 || compareFormula1 === compareFormula2}
            sx={{ minWidth: 170, whiteSpace: 'nowrap' }}
          >
            {compareLoading ? 'Comparing...' : 'Compare Formulas'}
          </Button>
        </Stack>

        {compareError && <Alert severity="error" sx={{ mt: 2 }}>{compareError}</Alert>}

        {manualComparison && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {manualComparison.firstName} — {manualComparison.firstVersion}
              {'  vs  '}
              {manualComparison.secondName} — {manualComparison.secondVersion}
            </Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell><b>Ingredient / Desc</b></TableCell>
                    <TableCell align="right"><b>Formula 1 — Absolute %</b></TableCell>
                    <TableCell align="right"><b>Formula 2 — Absolute %</b></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {manualComparison.rows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{row.name}</TableCell>
                      <TableCell align="right">
                        {row.first
                          ? `${formatNumber(row.first.absolutePercent ?? row.first.percentage)}%`
                          : '—'}
                      </TableCell>
                      <TableCell align="right">
                        {row.second
                          ? `${formatNumber(row.second.absolutePercent ?? row.second.percentage)}%`
                          : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {manualComparison.rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} align="center">
                        Neither formula has saved ingredients.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Box>
          </Box>
        )}
      </Paper>

      {/* SIMILAR FORMULAS */}

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h6">
              Similar Formulas
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Find existing formulas with similar ingredients
              and proportions.
            </Typography>
          </Box>

          <Button
            variant="contained"
            startIcon={<Search />}
            onClick={findSimilarFormulas}
            disabled={
              similarLoading || currentIngredients.length === 0
            }
          >
            {similarLoading
              ? 'Comparing...'
              : 'Find Similar Formulas'}
          </Button>
        </Stack>

        {currentIngredients.length === 0 && (
          <Alert severity="info">
            This formula has no ingredients to compare.
          </Alert>
        )}

        {similarError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {similarError}
          </Alert>
        )}

        {similarLoading && (
          <Typography color="text.secondary">
            Comparing with existing formulas...
          </Typography>
        )}

        {!similarLoading &&
          similarSearched &&
          !similarError &&
          similarMatches.length === 0 && (
            <Alert severity="info">
              No similar formulas were found.
            </Alert>
          )}

        {!similarLoading &&
          similarMatches.map((match) => {
            const sharedMaterials =
              match.sharedMaterials ||
              match.matchedIngredients?.filter(
                (item) => item.sourceType !== 'Accord'
              ) ||
              []

            const sharedAccords =
              match.sharedAccords ||
              match.matchedIngredients?.filter(
                (item) => item.sourceType === 'Accord'
              ) ||
              []

            const onlyMaterialsInCurrent =
              match.onlyMaterialsInCurrent ||
              (match.onlyInCurrent || []).filter(
                (item) => item.sourceType !== 'Accord'
              )

            const onlyAccordsInCurrent =
              match.onlyAccordsInCurrent ||
              (match.onlyInCurrent || []).filter(
                (item) => item.sourceType === 'Accord'
              )

            const onlyMaterialsInCandidate =
              match.onlyMaterialsInCandidate ||
              (match.onlyInCandidate || []).filter(
                (item) => item.sourceType !== 'Accord'
              )

            const onlyAccordsInCandidate =
              match.onlyAccordsInCandidate ||
              (match.onlyInCandidate || []).filter(
                (item) => item.sourceType === 'Accord'
              )

            return (
              <Paper
                key={match.formulaId}
                variant="outlined"
                sx={{ p: 2, mb: 2 }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ sm: 'center' }}
                  spacing={1}
                >
                  <Box>
                    <Typography fontWeight={700}>
                      {match.name}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                    >
                      {match.code || 'No code'}
                      {match.product ? ` • ${match.product}` : ''}
                      {' • '}
                      Version {match.currentVersion}
                    </Typography>
                  </Box>

                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <Chip
                      label={`${formatNumber(match.similarity)}% similar`}
                      color={getSimilarityColor(match.similarity)}
                    />

                    <Button
                      size="small"
                      onClick={() =>
                        navigate(`/formulas/${match.formulaId}`)
                      }
                    >
                      View Formula
                    </Button>
                  </Stack>
                </Stack>

                <Stack
                  direction="row"
                  spacing={1}
                  flexWrap="wrap"
                  sx={{ mt: 2, gap: 1 }}
                >
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Ingredient overlap: ${formatNumber(match.ingredientOverlap)}%`}
                  />

                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Proportion similarity: ${formatNumber(match.percentageSimilarity)}%`}
                  />

                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${match.sharedIngredientCount} shared ingredients`}
                  />
                </Stack>

                {/* SHARED MATERIALS */}

                {renderSharedIngredients(
                  sharedMaterials,
                  'Shared Materials'
                )}

                {/* SHARED ACCORDS */}

                {renderSharedIngredients(
                  sharedAccords,
                  'Shared Accords'
                )}

                {/* UNIQUE INGREDIENTS */}

                <Typography
                  variant="subtitle1"
                  fontWeight={700}
                  sx={{ mt: 3, mb: 1 }}
                >
                  Ingredients unique to each formula
                </Typography>

                <Stack
                  direction={{ xs: 'column', lg: 'row' }}
                  spacing={3}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={600} sx={{ mb: 1 }}>
                      Current Formula
                    </Typography>

                    {renderUniqueIngredients(
                      onlyMaterialsInCurrent,
                      'Only Materials'
                    )}

                    {renderUniqueIngredients(
                      onlyAccordsInCurrent,
                      'Only Accords'
                    )}
                  </Box>

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={600} sx={{ mb: 1 }}>
                      Matching Formula
                    </Typography>

                    {renderUniqueIngredients(
                      onlyMaterialsInCandidate,
                      'Only Materials'
                    )}

                    {renderUniqueIngredients(
                      onlyAccordsInCandidate,
                      'Only Accords'
                    )}
                  </Box>
                </Stack>
              </Paper>
            )
          })}
      </Paper>

      {/* VERSION HISTORY */}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Version History
        </Typography>

        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell><b>Version</b></TableCell>
              <TableCell><b>Ingredients</b></TableCell>
              <TableCell><b>Yield</b></TableCell>
              <TableCell><b>Created</b></TableCell>
              <TableCell><b>Change Notes</b></TableCell>
              <TableCell align="right"><b>Action</b></TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {[...(formula.versions || [])]
              .sort((a, b) => b.version - a.version)
              .map((version) => (
                <TableRow
                  key={version._id || version.version}
                  hover
                >
                  <TableCell>
                    <Typography fontWeight={600}>
                      {getVersionName(version)}
                    </Typography>

                    {version.version === formula.currentVersion && (
                      <Chip
                        size="small"
                        color="success"
                        label="Current"
                        sx={{ mt: 0.5 }}
                      />
                    )}
                  </TableCell>

                  <TableCell>
                    {version.ingredients?.length || 0}
                  </TableCell>

                  <TableCell>
                    {version.yieldTarget ?? '—'}{' '}
                    {version.yieldTarget != null
                      ? version.yieldUnit || 'g'
                      : ''}
                  </TableCell>

                  <TableCell>
                    {version.createdAt
                      ? new Date(
                          version.createdAt
                        ).toLocaleString()
                      : '—'}
                  </TableCell>

                  <TableCell>
                    {version.changeNotes || '—'}
                  </TableCell>

                  <TableCell align="right">
                    <Button
                      size="small"
                      startIcon={<Visibility />}
                      onClick={() =>
                        navigate(
                          `/formulas/${id}/versions/${version._id || version.version}`
                        )
                      }
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}

            {(!formula.versions ||
              formula.versions.length === 0) && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  No version history.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* EDIT / NEW VERSION */}

      <FormulaEditorDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialFormula={formula}
        materials={materials}
        accords={accords}
        onSaved={async () => {
          setToast({
            severity: 'success',
            message: 'New Formula version saved successfully',
          })

          await load()

          setSimilarSearched(false)
          setSimilarMatches([])
        }}
      />

      {/* DELETE DIALOG */}

      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
      >
        <DialogTitle>Delete Formula?</DialogTitle>

        <DialogContent>
          <Typography>
            Delete <b>{formula.name}</b> and all its saved
            versions? This cannot be undone.
          </Typography>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setDeleteOpen(false)}
            disabled={deleting}
          >
            Cancel
          </Button>

          <Button
            color="error"
            variant="contained"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Formula'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* NOTIFICATION */}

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
    </Box>
  )
}
