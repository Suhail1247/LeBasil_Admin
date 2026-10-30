import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import {
  AppBar,
  Avatar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Menu,
  MenuItem,
  Divider,
} from '@mui/material'

import {
  Dashboard,
  Science,
  Inventory2,
  Biotech,
  Factory,
  Menu as MenuIcon,
} from '@mui/icons-material'

import { useAuth } from '../auth'

const width = 260

const items = [
  ['Dashboard', '/dashboard', <Dashboard />],
  ['Materials', '/materials', <Science />],
  ['Inventory', '/inventory', <Inventory2 />],
  ['Formulas', '/formulas', <Biotech />],
  ['Production', '/production', <Factory />],
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState(null)

  const nav = useNavigate()
  const loc = useLocation()
  const { user, logout } = useAuth()

  const currentPage =
    items.find((item) => item[1] === loc.pathname)?.[0] ||
    'Perfumery OS'

  const drawer = (
    <Box
      sx={{
        height: '100%',
        bgcolor: '#000000',
        color: '#ffffff',
      }}
    >
      {/* Sidebar Header */}
      <Box sx={{ p: 2.5 }}>
        <Typography
          variant="h6"
          fontWeight={900}
          sx={{
            color: '#ffffff',
          }}
        >
          Le Basil's
        </Typography>

        <Typography
          variant="caption"
          sx={{
            color: '#ffffff',
            opacity: 0.6,
          }}
        >
          Manufacturing • R&D • Finance
        </Typography>
      </Box>

      <Divider
        sx={{
          borderColor: '#ffffff',
          opacity: 0.2,
        }}
      />

      {/* Sidebar Navigation */}
      <List sx={{ p: 1 }}>
        {items.map(([label, path, icon]) => (
          <ListItemButton
            key={path}
            selected={loc.pathname === path}
            onClick={() => {
              nav(path)
              setOpen(false)
            }}
            sx={{
              color: '#ffffff',
              borderRadius: 0,
              mb: 0.3,

              '&:hover': {
                bgcolor: '#1a1a1a',
                color: '#ffffff',
              },

              '&.Mui-selected': {
                bgcolor: '#ffffff',
                color: '#000000',
              },

              '&.Mui-selected:hover': {
                bgcolor: '#ffffff',
                color: '#000000',
              },
            }}
          >
            <ListItemIcon
              sx={{
                color: 'inherit',
                minWidth: 40,
              }}
            >
              {icon}
            </ListItemIcon>

            <ListItemText
              primary={label}
              slotProps={{
                primary: {
                  fontWeight:
                    loc.pathname === path ? 700 : 400,
                },
              }}
            />
          </ListItemButton>
        ))}
      </List>
    </Box>
  )

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        width: '100%',
        bgcolor: '#000000',
      }}
    >
      {/* =========================
          DESKTOP SIDEBAR
      ========================= */}
      <Drawer
        variant="permanent"
        sx={{
          display: {
            xs: 'none',
            md: 'block',
          },

          width,

          flexShrink: 0,

          '& .MuiDrawer-paper': {
            width,
            boxSizing: 'border-box',

            border: 0,
            borderRight: '1px solid #ffffff',

            bgcolor: '#000000',
            color: '#ffffff',
          },
        }}
      >
        {drawer}
      </Drawer>

      {/* =========================
          MOBILE SIDEBAR
      ========================= */}
      <Drawer
        variant="temporary"
        open={open}
        onClose={() => setOpen(false)}
        sx={{
          display: {
            xs: 'block',
            md: 'none',
          },

          '& .MuiDrawer-paper': {
            width,
            bgcolor: '#000000',
            color: '#ffffff',
          },
        }}
      >
        {drawer}
      </Drawer>

      {/* =========================
          MAIN APPLICATION
      ========================= */}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: '100vh',
          bgcolor: '#000000',
        }}
      >
        {/* =========================
            TOP BAR
        ========================= */}
        <AppBar
          position="fixed"
          elevation={0}
          sx={{
            left: {
              xs: 0,
              md: `${width}px`,
            },

            width: {
              xs: '100%',
              md: `calc(100% - ${width}px)`,
            },

            bgcolor: '#000000',
            color: '#ffffff',

            borderBottom: '1px solid #ffffff',
          }}
        >
          <Toolbar>
            {/* Mobile Menu */}
            <IconButton
              onClick={() => setOpen(true)}
              sx={{
                display: {
                  xs: 'flex',
                  md: 'none',
                },
                mr: 1,
                color: '#ffffff',
              }}
            >
              <MenuIcon />
            </IconButton>

            {/* Page Title */}
            <Typography
              fontWeight={800}
              sx={{
                flex: 1,
                color: '#ffffff',
              }}
            >
              {currentPage}
            </Typography>

            {/* Profile */}
            <IconButton
              onClick={(e) =>
                setAnchor(e.currentTarget)
              }
            >
              <Avatar
                sx={{
                  bgcolor: '#ffffff',
                  color: '#000000',
                }}
              >
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </Avatar>
            </IconButton>

            {/* Profile Menu */}
            <Menu
              anchorEl={anchor}
              open={Boolean(anchor)}
              onClose={() => setAnchor(null)}
            >
              <MenuItem disabled>
                {user?.email}
              </MenuItem>

              <MenuItem
                onClick={() => {
                  setAnchor(null)
                  nav('/settings')
                }}
              >
                Settings
              </MenuItem>

              <MenuItem
                onClick={() => {
                  setAnchor(null)
                  logout()
                }}
              >
                Logout
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        {/* =========================
            PAGE BACKGROUND
        ========================= */}
        <Box
          component="main"
          sx={{
            minHeight: '100vh',
            bgcolor: '#000000',

            pt: '64px',

            px: {
              xs: 2,
              md: 3.5,
            },

            pb: 4,

            color: '#ffffff',
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}