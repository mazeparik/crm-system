// src/pages/LoginForm.js
import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  InputAdornment,
  Alert,
  Collapse,
  Link,
} from '@mui/material';

import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';

import api from '../api';

const LoginForm = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [haslo, setHaslo] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const parseUserFromLoginResponse = (data) => {
    if (data?.auth && data.user) return { email: data.user.email, role: data.user.role };
    if (data?.auth && data.email) return { email: data.email, role: data.role };
    if (data?.email) return { email: data.email, role: data.role || '' };
    return null;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr('');

    if (!email.trim() || !haslo.trim()) {
      setErr('Wpisz e-mail i hasło.');
      return;
    }

    try {
      setLoading(true);

      const res = await api.post('/api/login', {
        email: email.trim(),
        password: haslo,
      });

      const user = parseUserFromLoginResponse(res.data);

      localStorage.setItem('isAuthenticated', 'true');
      localStorage.setItem('userEmail', user?.email || email.trim());
      localStorage.setItem('userRole', user?.role || '');

      navigate('/dashboard', { replace: true });
    } catch (e2) {
      console.error('Login error:', e2);
      setErr('Nie udało się zalogować. Sprawdź dane i spróbuj ponownie.');
      localStorage.removeItem('isAuthenticated');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userRole');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        position: 'relative',
        overflow: 'hidden',
        background:
          'radial-gradient(circle at 20% 15%, rgba(170, 230, 255, 0.95) 0%, rgba(210, 244, 255, 0.85) 30%, rgba(235, 248, 255, 0.95) 60%, rgba(255,255,255,1) 100%)',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 15% 80%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 50%),' +
            'radial-gradient(circle at 45% 92%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 52%),' +
            'radial-gradient(circle at 78% 85%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 55%)',
          filter: 'blur(1px)',
          pointerEvents: 'none',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 80% 20%, rgba(120, 210, 255, 0.35) 0%, rgba(120, 210, 255, 0) 55%)',
          pointerEvents: 'none',
        },
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 520,
          borderRadius: 6,
          p: { xs: 3, sm: 4 },
          position: 'relative',
          zIndex: 1,
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.35) 100%)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.6)',
          boxShadow: '0 20px 60px rgba(2, 20, 40, 0.12)',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <IconButton
            sx={{
              width: 46,
              height: 46,
              borderRadius: 3,
              backgroundColor: 'rgba(255,255,255,0.7)',
              border: '1px solid rgba(255,255,255,0.9)',
              boxShadow: '0 10px 30px rgba(2, 20, 40, 0.08)',
              '&:hover': { backgroundColor: 'rgba(255,255,255,0.85)' },
            }}
            aria-label="Back"
            onClick={() => navigate('/')}
          >
            <ArrowForwardIcon sx={{ transform: 'rotate(180deg)' }} />
          </IconButton>
        </Box>

        <Typography
          variant="h4"
          sx={{ textAlign: 'center', fontWeight: 800, letterSpacing: 0.2 }}
        >
          Logowanie do CRM
        </Typography>
        <Typography
          sx={{
            textAlign: 'center',
            mt: 1,
            mb: 3,
            opacity: 0.8,
            fontSize: 14,
          }}
        >
          Wpisz dane logowania, aby wejść do panelu.
        </Typography>

        <Collapse in={!!err}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {err}
          </Alert>
        </Collapse>

        <Box component="form" onSubmit={handleLogin}>
          <TextField
            fullWidth
            placeholder="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={{
              mb: 1.5,
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                backgroundColor: 'rgba(255,255,255,0.65)',
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <PersonOutlineIcon sx={{ opacity: 0.7 }} />
                </InputAdornment>
              ),
            }}
          />

          <TextField
            fullWidth
            placeholder="Hasło"
            type="password"
            value={haslo}
            onChange={(e) => setHaslo(e.target.value)}
            sx={{
              mb: 2.2,
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                backgroundColor: 'rgba(255,255,255,0.65)',
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockOutlinedIcon sx={{ opacity: 0.7 }} />
                </InputAdornment>
              ),
            }}
          />

          <Button
            type="submit"
            fullWidth
            disabled={loading}
            sx={{
              py: 1.4,
              borderRadius: 3,
              fontWeight: 800,
              textTransform: 'none',
              background: 'linear-gradient(180deg, #0f172a 0%, #111827 100%)',
              boxShadow: '0 18px 45px rgba(2, 20, 40, 0.22)',
              '&:hover': {
                background: 'linear-gradient(180deg, #111827 0%, #0b1220 100%)',
              },
            }}
            variant="contained"
          >
            {loading ? 'Logowanie…' : 'Zaloguj się'}
          </Button>

          <Box
            sx={{
              mt: 2,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            <Link component={RouterLink} to="/reset-password" underline="hover" sx={{ fontSize: 13 }}>
              Nie pamiętasz hasła?
            </Link>

            <Link component={RouterLink} to="/" underline="hover" sx={{ fontSize: 13 }}>
              Wróć do ekranu powitalnego
            </Link>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

export default LoginForm;
