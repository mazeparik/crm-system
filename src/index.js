// src/index.js
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from './theme';

const root = ReactDOM.createRoot(document.getElementById('root'));

const appTheme = theme('light'); // або 'dark'

root.render(
  <React.StrictMode>
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      {/* ОБГОРТКА, щоб фон теми застосувався до всього вікна */}
      <div style={{ minHeight: '100vh', backgroundColor: appTheme.palette.background.default }}>
        <App />
      </div>
    </ThemeProvider>
  </React.StrictMode>
);

reportWebVitals();
