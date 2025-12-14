// src/theme.js
import { createTheme } from '@mui/material/styles';

export const theme = (mode='light') => createTheme({
  palette:{
    mode,
    primary:{ main:'#2563eb' },
    secondary:{ main:'#7c3aed' },
    background:{
      default: mode==='dark' ? '#0f172a' : '#f5f7fb', // фон всього body
      paper:    mode==='dark' ? '#111827' : '#ffffff' // фон Paper / Card
    }
  },
  shape:{ borderRadius:12 },
  typography:{ fontFamily: `'Inter', system-ui, -apple-system, Segoe UI, Roboto, Arial` },
  components:{
    MuiPaper:{ styleOverrides:{ root:{ padding:16, boxShadow:'0 8px 24px rgba(0,0,0,.06)' }}},
    MuiButton:{ defaultProps:{ variant:'contained' } }
  }
});
