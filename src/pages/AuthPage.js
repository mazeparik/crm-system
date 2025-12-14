// src/pages/AuthPage.js
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Paper, Typography, Button, IconButton } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

const AuthPage = () => {
  const navigate = useNavigate();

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
          textAlign: 'center',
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
            aria-label="Go"
          >
            <ArrowForwardIcon />
          </IconButton>
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: 0.2 }}>
          Witamy w CRM
        </Typography>
        <Typography sx={{ mt: 1, mb: 3, opacity: 0.8, fontSize: 14 }}>
          Zaloguj się, aby przejść do systemu.
        </Typography>

        <Button
          variant="contained"
          onClick={() => navigate('/login')}
          sx={{
            px: 4,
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
        >
          Zaloguj się
        </Button>

        <Typography sx={{ mt: 3, fontSize: 12, opacity: 0.75 }}>
          Dodawanie nowych użytkowników jest dostępne z poziomu systemu (tylko dla roli <b>admin</b>).
        </Typography>
      </Paper>
    </Box>
  );
};

export default AuthPage;
