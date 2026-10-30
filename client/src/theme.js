import { createTheme } from '@mui/material/styles'

export default createTheme({
  palette: {
    mode: 'dark',

    primary: {
      main: '#ffffff',
      contrastText: '#000000',
    },

    secondary: {
      main: '#ffffff',
      contrastText: '#000000',
    },

    background: {
      default: '#000000',
      paper: '#000000',
    },

    text: {
      primary: '#ffffff',
      secondary: '#cccccc',
    },
  },

  typography: {
    fontFamily: 'Inter, Roboto, Arial, sans-serif',

    button: {
      textTransform: 'none',
      fontWeight: 700,
    },
  },

  shape: {
    borderRadius: 12,
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          backgroundColor: '#000000',
        },

        body: {
          margin: 0,
          backgroundColor: '#000000',
          color: '#ffffff',
        },

        '#root': {
          minHeight: '100vh',
          backgroundColor: '#000000',
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: '#000000',
          color: '#ffffff',
        },
      },
    },

    MuiButton: {
      styleOverrides: {
        contained: {
          backgroundColor: '#ffffff',
          color: '#000000',

          '&:hover': {
            backgroundColor: '#eeeeee',
          },
        },

        outlined: {
          borderColor: '#ffffff',
          color: '#ffffff',

          '&:hover': {
            borderColor: '#ffffff',
            backgroundColor: '#111111',
          },
        },

        text: {
          color: '#ffffff',
        },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: {
          color: '#ffffff',
          borderColor: '#333333',
        },

        head: {
          color: '#ffffff',
          fontWeight: 700,
        },
      },
    },

    MuiInputBase: {
      styleOverrides: {
        root: {
          color: '#ffffff',
          backgroundColor: '#000000',
        },

        input: {
          color: '#ffffff',
        },
      },
    },

    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: '#ffffff',
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: '#000000',

          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#ffffff',
          },

          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#ffffff',
          },

          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#ffffff',
          },
        },
      },
    },

    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: '#000000',
          color: '#ffffff',
        },
      },
    },

    MuiMenuItem: {
      styleOverrides: {
        root: {
          color: '#ffffff',

          '&:hover': {
            backgroundColor: '#222222',
          },
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: '#000000',
          color: '#ffffff',
        },
      },
    },

    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: '#ffffff',
        },
      },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          color: '#ffffff',
        },
      },
    },
  },
})