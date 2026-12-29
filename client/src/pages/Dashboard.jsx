
import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Card,
  CardContent,
  Grid,
  Stack,
  Typography,
} from '@mui/material'
import {
  Inventory2,
  Biotech,
  Factory,
  LocalFlorist,
  Warning,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import api from '../api'

function Kpi({ icon, label, value, sub, onClick }) {
  return (
    <Card
      onClick={onClick}
      sx={{
        height: '100%',
        cursor: 'pointer',
        transition: '0.2s',
        '&:hover': {
          transform: 'translateY(-3px)',
          boxShadow: 4,
        },
      }}
    >
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box
            sx={{
              p: 1.2,
              bgcolor: '#f2e8ed',
              borderRadius: 2,
              color: '#7a3e55',
            }}
          >
            {icon}
          </Box>

          <Box>
            <Typography color="text.secondary" variant="body2">
              {label}
            </Typography>

            <Typography variant="h5" fontWeight={900}>
              {value}
            </Typography>

            {sub && (
              <Typography variant="caption" color="text.secondary">
                {sub}
              </Typography>
            )}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  )
}

function AreaLink({ label, path, navigate }) {
  return (
    <Typography
      onClick={() => navigate(path)}
      sx={{
        cursor: 'pointer',
        color: '#7a3e55',
        fontWeight: 600,
        '&:hover': {
          textDecoration: 'underline',
        },
      }}
    >
      {label}
    </Typography>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()

  const [d, setD] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((x) => setD(x.data))
      .catch((e) =>
        setErr(
          e.response?.data?.message || 'Dashboard unavailable'
        )
      )
  }, [])

  if (err) {
    return <Alert severity="error">{err}</Alert>
  }

  if (!d) {
    return <Typography>Loading dashboard…</Typography>
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5 }}>
        Dashboard
      </Typography>

      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Overview of your perfumery operation
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi
            icon={<Inventory2 />}
            label="Materials"
            value={d.materials}
            onClick={() => navigate('/materials')}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi
            icon={<Biotech />}
            label="Active Formulas"
            value={d.formulas}
            onClick={() => navigate('/formulas')}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi
            icon={<Factory />}
            label="Open Batches"
            value={d.batches}
            sub="View ongoing production"
            onClick={() => navigate('/production')}
          />
        </Grid>

        {/* <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi
            icon={<LocalFlorist />}
            label="Products"
            value={d.products}
            onClick={() => navigate('/products')}
          />
        </Grid> */}

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi
            icon={<Warning />}
            label="Low Stock"
            value={d.lowStock}
            sub="View items requiring attention"
            onClick={() => navigate('/low-stock')}
          />
        </Grid>
      </Grid>

      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
            Operating Areas
          </Typography>

          <Stack
            direction="row"
            flexWrap="wrap"
            alignItems="center"
            spacing={1}
            useFlexGap
          >
            <AreaLink
              label="Materials"
              path="/materials"
              navigate={navigate}
            />

            <Typography color="text.secondary">→</Typography>

            <AreaLink
              label="Inventory"
              path="/inventory"
              navigate={navigate}
            />

            <Typography color="text.secondary">→</Typography>

            <AreaLink
              label="Formulas"
              path="/formulas"
              navigate={navigate}
            />

            <Typography color="text.secondary">→</Typography>

            <AreaLink
              label="Production"
              path="/production"
              navigate={navigate}
            />

            {/* <Typography color="text.secondary">→</Typography>

            <AreaLink
              label="Evaluation"
              path="/evaluation"
              navigate={navigate}
            /> */}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
