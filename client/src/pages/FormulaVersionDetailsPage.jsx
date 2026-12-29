
import { useEffect, useMemo, useState } from 'react'
import {
    Alert,
    Box,
    Button,
    Chip,
    Divider,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { ArrowBack } from '@mui/icons-material'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api'

const formatNumber = (value) => {
    if (value == null || value === '') return '—'

    const number = Number(value)

    if (!Number.isFinite(number)) return '—'

    return number.toFixed(2).replace(/\.00$/, '')
}

const formatDate = (value) => {
    if (!value) return '—'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return '—'

    return date.toLocaleString()
}

const getVersion = (formula, versionId) => {
    if (!Array.isArray(formula?.versions)) return null

    return formula.versions.find(
        (version) =>
            String(version._id) === String(versionId) ||
            String(version.version) === String(versionId)
    ) || null
}

const getSourceType = (ingredient) => {
    if (
        ingredient.sourceType === 'Accord' ||
        ingredient.accordId
    ) {
        return 'Accord'
    }

    return 'Material'
}

const getSourceName = (ingredient) => {
    if (getSourceType(ingredient) === 'Accord') {
        return (
            ingredient.accordId?.name ||
            ingredient.materialName ||
            'Unknown Accord'
        )
    }

    return (
        ingredient.materialId?.name ||
        ingredient.materialName ||
        'Unknown Material'
    )
}

export default function FormulaVersionDetailsPage() {
    const { id, versionId } = useParams()
    const navigate = useNavigate()

    const [formula, setFormula] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        const loadFormula = async () => {
            try {
                setLoading(true)
                setError('')
                setFormula(null)

                const response = await api.get(`/formulas/${id}`)

                if (active) {
                    setFormula(response.data)
                }
            } catch (e) {
                if (active) {
                    setError(
                        e.response?.data?.message ||
                        'Could not load Formula version'
                    )
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        loadFormula()

        return () => {
            active = false
        }
    }, [id])

    const version = useMemo(
        () => getVersion(formula, versionId),
        [formula, versionId]
    )

    const ingredients = version?.ingredients || []

    const materials = ingredients.filter(
        (item) => getSourceType(item) === 'Material'
    )

    const accords = ingredients.filter(
        (item) => getSourceType(item) === 'Accord'
    )

    const totalQuantity = ingredients.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    )

    const renderIngredientTable = (items, type) => (
        <TableContainer component={Paper} variant="outlined">
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell>Ingredient</TableCell>
                        <TableCell>Quantity</TableCell>
                        <TableCell>Unit</TableCell>
                        <TableCell>Relative %</TableCell>
                        <TableCell>Absolute %</TableCell>
                        {type === 'Material' && (
                            <TableCell>Diluent</TableCell>
                        )}
                    </TableRow>
                </TableHead>

                <TableBody>
                    {items.length === 0 ? (
                        <TableRow>
                            <TableCell
                                colSpan={type === 'Material' ? 6 : 5}
                                align="center"
                            >
                                <Typography
                                    color="text.secondary"
                                    variant="body2"
                                >
                                    No {type.toLowerCase()} ingredients
                                </Typography>
                            </TableCell>
                        </TableRow>
                    ) : (
                        items.map((item, index) => (
                            <TableRow
                                key={
                                    item._id ||
                                    `${type}-${index}`
                                }
                            >
                                <TableCell>
                                    <Typography fontWeight={600}>
                                        {getSourceName(item)}
                                    </Typography>
                                </TableCell>

                                <TableCell>
                                    {formatNumber(item.quantity)}
                                </TableCell>

                                <TableCell>
                                    {item.unit || '—'}
                                </TableCell>

                                <TableCell>
                                    {formatNumber(item.relativePercent)}%
                                </TableCell>

                                <TableCell>
                                    {formatNumber(
                                        item.absolutePercent ??
                                        item.percentage
                                    )}%
                                </TableCell>

                                {type === 'Material' && (
                                    <TableCell>
                                        {item.isDiluent ? (
                                            <Chip
                                                label="Yes"
                                                size="small"
                                                color="info"
                                            />
                                        ) : (
                                            'No'
                                        )}
                                    </TableCell>
                                )}
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </TableContainer>
    )

    if (loading) {
        return (
            <Typography>
                Loading Formula version...
            </Typography>
        )
    }

    if (error) {
        return (
            <Alert severity="error">
                {error}
            </Alert>
        )
    }

    if (!formula) {
        return (
            <Alert severity="error">
                Formula not found.
            </Alert>
        )
    }

    if (!version) {
        return (
            <Box>
                <Button
                    startIcon={<ArrowBack />}
                    onClick={() => navigate(`/formulas/${id}`)}
                    sx={{ mb: 2 }}
                >
                    Back to Formula
                </Button>

                <Alert severity="warning">
                    The requested Formula version could not be found.
                </Alert>
            </Box>
        )
    }

    const versionName =
        version.versionName?.trim() ||
        `Version ${version.version || versionId}`

    const isCurrent =
        Number(version.version) === Number(formula.currentVersion)

    return (
        <Box>
            <Button
                startIcon={<ArrowBack />}
                onClick={() => navigate(`/formulas/${id}`)}
                sx={{ mb: 2 }}
            >
                Back to Formula
            </Button>

            {/* HEADER */}

            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                spacing={2}
                sx={{ mb: 3 }}
            >
                <Box>
                    <Typography
                        variant="h4"
                        fontWeight={800}
                    >
                        {formula.name}
                    </Typography>

                    <Typography color="text.secondary">
                        {formula.code || 'No code'}
                        {formula.product
                            ? ` • ${formula.product}`
                            : ''}
                    </Typography>
                </Box>

                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                >
                    <Chip
                        label={versionName}
                        color="primary"
                    />

                    {isCurrent && (
                        <Chip
                            label="Current"
                            color="success"
                        />
                    )}
                </Stack>
            </Stack>

            {/* VERSION INFORMATION */}

            <Paper
                variant="outlined"
                sx={{ p: 3, mb: 3 }}
            >
                <Typography
                    variant="h6"
                    fontWeight={700}
                    sx={{ mb: 2 }}
                >
                    Version Information
                </Typography>

                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={3}
                    flexWrap="wrap"
                >
                    <Box>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Version Number
                        </Typography>

                        <Typography fontWeight={600}>
                            {version.version || '—'}
                        </Typography>
                    </Box>

                    <Box>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Created Date
                        </Typography>

                        <Typography fontWeight={600}>
                            {formatDate(version.createdAt)}
                        </Typography>
                    </Box>

                    <Box>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Total Ingredients
                        </Typography>

                        <Typography fontWeight={600}>
                            {ingredients.length}
                        </Typography>
                    </Box>

                    <Box>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Total Quantity
                        </Typography>

                        <Typography fontWeight={600}>
                            {formatNumber(totalQuantity)}
                        </Typography>
                    </Box>
                </Stack>

                {version.changeNotes && (
                    <>
                        <Divider sx={{ my: 2 }} />

                        <Typography
                            variant="subtitle2"
                            fontWeight={700}
                            sx={{ mb: 1 }}
                        >
                            Version Change Notes
                        </Typography>

                        <Typography
                            color="text.secondary"
                            sx={{ whiteSpace: 'pre-wrap' }}
                        >
                            {version.changeNotes}
                        </Typography>
                    </>
                )}
            </Paper>

            {/* MATERIALS */}

            <Box sx={{ mb: 3 }}>
                <Typography
                    variant="h6"
                    fontWeight={700}
                    sx={{ mb: 1.5 }}
                >
                    Materials ({materials.length})
                </Typography>

                {renderIngredientTable(materials, 'Material')}
            </Box>

            {/* ACCORDS */}

            <Box sx={{ mb: 3 }}>
                <Typography
                    variant="h6"
                    fontWeight={700}
                    sx={{ mb: 1.5 }}
                >
                    Accords ({accords.length})
                </Typography>

                {renderIngredientTable(accords, 'Accord')}
            </Box>

            {/* PREPARATION PROCESS */}

            <Paper
                variant="outlined"
                sx={{ p: 3, mb: 3 }}
            >
                <Typography
                    variant="h6"
                    fontWeight={700}
                    sx={{ mb: 1.5 }}
                >
                    Preparation Process
                </Typography>

                <Typography
                    color="text.secondary"
                    sx={{ whiteSpace: 'pre-wrap' }}
                >
                    {version.process || 'No preparation process recorded.'}
                </Typography>
            </Paper>

            {/* YIELD */}

            <Paper
                variant="outlined"
                sx={{ p: 3, mb: 3 }}
            >
                <Typography
                    variant="h6"
                    fontWeight={700}
                    sx={{ mb: 1.5 }}
                >
                    Expected Yield
                </Typography>

                <Typography variant="h5" fontWeight={700}>
                    {version.yieldTarget != null
                        ? `${formatNumber(version.yieldTarget)} ${version.yieldUnit || 'g'}`
                        : 'Not specified'}
                </Typography>
            </Paper>

            <Button
                startIcon={<ArrowBack />}
                onClick={() => navigate(`/formulas/${id}`)}
            >
                Back to Formula Details
            </Button>
        </Box>
    )
}
