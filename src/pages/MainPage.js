// src/pages/MainPage.js
import React, { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import {
  Box,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button as MuiButton,
} from '@mui/material';

import api from '../api';

// pages
import HomePage from './HomePage';
import ContactsPage from './ContactsPage';
import TransactionsPage from './TransactionsPage';
import TasksPage from './TasksPage';
import ReportsPage from './ReportsPage';

// icons
import MenuIcon from '@mui/icons-material/Menu';
import HomeIcon from '@mui/icons-material/Home';
import ContactsIcon from '@mui/icons-material/Contacts';
import PaidIcon from '@mui/icons-material/Paid';
import ChecklistIcon from '@mui/icons-material/Checklist';
import BarChartIcon from '@mui/icons-material/BarChart';
import PersonAddAltIcon from '@mui/icons-material/PersonAddAlt';
import LogoutIcon from '@mui/icons-material/Logout';

const MainPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [me, setMe] = useState(null); // { email, role }
  const [loading, setLoading] = useState(true);

  // sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // add-user dialog
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [addUserLoading, setAddUserLoading] = useState(false);
  const [addUserError, setAddUserError] = useState('');
  const [addUserSuccess, setAddUserSuccess] = useState('');

  // ---- load session (/api/me) ----
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const { data } = await api.get('/api/me');

        let user = null;
        if (data?.auth) {
          if (data.user && (data.user.email || data.user.role)) {
            user = { email: data.user.email || '', role: data.user.role || '' };
          } else if (data.email && data.role) {
            user = { email: data.email, role: data.role };
          }
        }

        if (!user) {
          localStorage.removeItem('isAuthenticated');
          localStorage.removeItem('userEmail');
          localStorage.removeItem('userRole');
          navigate('/login', { replace: true });
          return;
        }

        setMe(user);
        localStorage.setItem('isAuthenticated', 'true');
        localStorage.setItem('userEmail', user.email);
        localStorage.setItem('userRole', user.role);
      } catch (e) {
        console.error('GET /api/me failed:', e);
        setMe(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [navigate]);

  const isAdmin = me?.role === 'admin';

  const handleLogout = async () => {
    try {
      await api.post('/api/logout');
    } catch (_) {
      // ignore
    } finally {
      localStorage.removeItem('isAuthenticated');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userRole');
      navigate('/login');
    }
  };

  // ---- add user dialog ----
  const handleOpenAddUser = () => {
    setAddUserError('');
    setAddUserSuccess('');
    setNewUserEmail('');
    setAddUserOpen(true);
  };

  const handleCloseAddUser = () => setAddUserOpen(false);

  const handleSubmitAddUser = async (e) => {
    e.preventDefault();
    if (!newUserEmail.trim()) {
      setAddUserError('Podaj adres e-mail.');
      return;
    }

    try {
      setAddUserLoading(true);
      setAddUserError('');
      setAddUserSuccess('');

      await api.post('/api/register', { email: newUserEmail.trim() });

      setAddUserSuccess('Użytkownik został dodany. Hasło zostało wysłane na e-mail.');
      setNewUserEmail('');
    } catch (err) {
      console.error(err);
      setAddUserError('Nie udało się dodać użytkownika. Sprawdź e-mail lub spróbuj ponownie.');
    } finally {
      setAddUserLoading(false);
    }
  };

  const AddUserDialog = (
    <Dialog open={addUserOpen} onClose={handleCloseAddUser} fullWidth maxWidth="xs">
      <DialogTitle>Dodaj użytkownika (admin)</DialogTitle>
      <form onSubmit={handleSubmitAddUser}>
        <DialogContent>
          <TextField
            fullWidth
            label="E-mail"
            type="email"
            margin="normal"
            value={newUserEmail}
            onChange={(e) => setNewUserEmail(e.target.value)}
          />
          {addUserError && (
            <p style={{ color: 'red', fontSize: 13, marginTop: 4 }}>{addUserError}</p>
          )}
          {addUserSuccess && (
            <p style={{ color: 'green', fontSize: 13, marginTop: 4 }}>{addUserSuccess}</p>
          )}
        </DialogContent>
        <DialogActions>
          <MuiButton onClick={handleCloseAddUser} disabled={addUserLoading}>
            Anuluj
          </MuiButton>
          <MuiButton type="submit" variant="contained" disabled={addUserLoading}>
            {addUserLoading ? 'Wysyłanie…' : 'Zarejestruj'}
          </MuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );

  // ---- menu items ----
  const items = useMemo(
    () => [
      { to: '/dashboard', label: 'Home', icon: <HomeIcon fontSize="small" /> },
      { to: '/dashboard/contacts', label: 'Kontakty', icon: <ContactsIcon fontSize="small" /> },
      { to: '/dashboard/transactions', label: 'Transakcje', icon: <PaidIcon fontSize="small" /> },
      { to: '/dashboard/tasks', label: 'Zadania', icon: <ChecklistIcon fontSize="small" /> },
      { to: '/dashboard/reports', label: 'Raporty', icon: <BarChartIcon fontSize="small" /> },
    ],
    []
  );

  const isActive = (to) => {
    // exact for /dashboard, prefix for others
    if (to === '/dashboard') return location.pathname === '/dashboard';
    return location.pathname.startsWith(to);
  };

  if (loading) return <div style={{ padding: 20 }}>Ładowanie…</div>;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f3f4f6' }}>
      {/* SIDEBAR (fixed height, NO outer scroll; only menu area scrolls) */}
      <Box
        sx={{
          width: sidebarOpen ? 260 : 76,
          height: '100vh',
          position: 'sticky',
          top: 0,
          flexShrink: 0,

          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',

          bgcolor: '#ffffff',
          borderRight: '1px solid rgba(15,23,42,0.08)',
          px: 1,
          py: 1.5,
          boxSizing: 'border-box',
        }}
      >
        {/* header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, mb: 1.5 }}>
          <Tooltip title="Menu">
            <IconButton
              onClick={() => setSidebarOpen((v) => !v)}
              sx={{
                width: 44,
                height: 44,
                borderRadius: 3,
                border: '1px solid rgba(15,23,42,0.08)',
              }}
            >
              <MenuIcon />
            </IconButton>
          </Tooltip>

          {sidebarOpen && (
            <Box sx={{ lineHeight: 1.1 }}>
              <Box sx={{ fontWeight: 800, fontSize: 16, color: '#0f172a' }}>CRM Panel</Box>
              <Box sx={{ fontSize: 12, opacity: 0.65 }}>Dashboard</Box>
            </Box>
          )}
        </Box>

        {/* MENU (scrollable area if needed) */}
        <Box
          sx={{
            flex: 1,
            overflowY: 'auto',
            px: 0.5,
            pb: 1,
            '&::-webkit-scrollbar': { width: 6 },
            '&::-webkit-scrollbar-thumb': { background: 'rgba(15,23,42,0.15)', borderRadius: 8 },
          }}
        >
          {sidebarOpen && (
            <Box sx={{ fontSize: 12, fontWeight: 700, opacity: 0.6, px: 1.5, mb: 0.8 }}>
              MENU
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
            {items.map((it) => {
              const active = isActive(it.to);

              const row = (
                <Box
                  component={Link}
                  to={it.to}
                  sx={{
                    textDecoration: 'none',
                    color: '#0f172a',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.2,

                    px: 1.2,
                    py: 1.1,
                    borderRadius: 999,

                    transition: 'all .15s ease',
                    ...(active
                      ? {
                          bgcolor: 'rgba(59,130,246,0.12)',
                        }
                      : {
                          '&:hover': { bgcolor: 'rgba(15,23,42,0.05)' },
                        }),
                  }}
                >
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: active ? 'rgba(59,130,246,0.16)' : 'rgba(15,23,42,0.04)',
                      color: active ? '#2563eb' : '#111827',
                      flexShrink: 0,
                    }}
                  >
                    {it.icon}
                  </Box>
                  {sidebarOpen && <Box sx={{ fontWeight: 600, fontSize: 14 }}>{it.label}</Box>}
                </Box>
              );

              return sidebarOpen ? (
                <Box key={it.to}>{row}</Box>
              ) : (
                <Tooltip key={it.to} title={it.label} placement="right">
                  <Box>{row}</Box>
                </Tooltip>
              );
            })}
          </Box>
        </Box>

        {/* FOOTER (always visible, NO scroll to reach) */}
        <Box
          sx={{
            flexShrink: 0,
            px: 1,
            pt: 1,
            pb: 0.5,
            borderTop: '1px solid rgba(15,23,42,0.08)',
            bgcolor: '#fff',
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {isAdmin && (
              sidebarOpen ? (
                <MuiButton
                  variant="contained"
                  startIcon={<PersonAddAltIcon />}
                  onClick={handleOpenAddUser}
                  sx={{ borderRadius: 999, py: 1.1, textTransform: 'none', fontWeight: 700 }}
                >
                  Dodaj uzytkownika
                </MuiButton>
              ) : (
                <Tooltip title="Add User" placement="right">
                  <IconButton
                    onClick={handleOpenAddUser}
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      alignSelf: 'center',
                      bgcolor: 'rgba(37,99,235,0.12)',
                      color: '#2563eb',
                      border: '1px solid rgba(37,99,235,0.25)',
                      '&:hover': { bgcolor: 'rgba(37,99,235,0.18)' },
                    }}
                  >
                    <PersonAddAltIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )
            )}

            {sidebarOpen ? (
              <MuiButton
                variant="outlined"
                color="error"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{
                  borderRadius: 999,
                  py: 1.1,
                  textTransform: 'none',
                  fontWeight: 700,
                }}
              >
                Logout
              </MuiButton>
            ) : (
              <Tooltip title="Logout" placement="right">
                <IconButton
                  onClick={handleLogout}
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    alignSelf: 'center',
                    bgcolor: 'rgba(239,68,68,0.10)',
                    color: '#ef4444',
                    border: '1px solid rgba(239,68,68,0.25)',
                    '&:hover': { bgcolor: 'rgba(239,68,68,0.16)' },
                  }}
                >
                  <LogoutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>
      </Box>

      {/* MAIN CONTENT */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* TOP BAR (профіль справа зверху як на скріні) */}
<Box
  sx={{
    position: 'sticky',
    top: 0,
    zIndex: 10,
    display: 'flex',
    justifyContent: 'flex-end',
    px: 2,
    py: 1.5,
    bgcolor: 'transparent',
  }}
>
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.2,
      px: 2,
      py: 1.2,
      borderRadius: 999,
      bgcolor: '#fff',
      border: '1px solid rgba(15,23,42,0.06)',
      boxShadow: '0 10px 24px rgba(15, 23, 42, 0.08)',
      maxWidth: 420,
    }}
  >
    {/* Avatar */}
    <Box
      sx={{
        width: 44,
        height: 44,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        bgcolor: 'rgba(37, 99, 235, 0.12)',
        color: '#2563eb',
        fontWeight: 800,
        flexShrink: 0,
      }}
    >
      {me?.email ? me.email[0].toUpperCase() : 'O'}
    </Box>

    {/* Email + Role */}
    <Box sx={{ minWidth: 0, lineHeight: 1.1 }}>
      <Box
        sx={{
          fontWeight: 700,
          fontSize: 14,
          color: '#0f172a',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: 260,
        }}
        title={me?.email || ''}
      >
        {me?.email || ''}
      </Box>

      <Box sx={{ mt: 0.6 }}>
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            px: 1.2,
            py: 0.25,
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 700,
            bgcolor:
              me?.role === 'admin'
                ? 'rgba(239, 68, 68, 0.12)'
                : 'rgba(59, 130, 246, 0.12)',
            color:
              me?.role === 'admin'
                ? '#b91c1c'
                : '#1d4ed8',
            border:
              me?.role === 'admin'
                ? '1px solid rgba(239, 68, 68, 0.20)'
                : '1px solid rgba(59, 130, 246, 0.20)',
            textTransform: 'lowercase',
          }}
        >
          {me?.role || 'user'}
        </Box>
      </Box>
    </Box>
  </Box>
</Box>

        <Box sx={{ p: 2 }}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="contacts" element={<ContactsPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Routes>
        </Box>
      </Box>

      {AddUserDialog}
    </Box>
  );
};

export default MainPage;
