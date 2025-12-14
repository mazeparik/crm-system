import React, { useEffect, useState, useMemo } from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Grid,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
} from '@mui/material';

import ContactsIcon from '@mui/icons-material/Contacts';
import PaidIcon from '@mui/icons-material/Paid';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import PendingActionsIcon from '@mui/icons-material/PendingActions';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

import api from '../api';
import { getCurrentUser } from '../utils/auth';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const HomePage = () => {
  const currentUser = getCurrentUser();

  const [kontakty, setKontakty] = useState([]);
  const [transakcje, setTransakcje] = useState([]);
  const [zadania, setZadania] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAll = async () => {
      try {
        setError('');

        const [kontRes, transRes, zadRes] = await Promise.all([
          api.get('/api/kontakty'),
          api.get('/api/transakcje'),
          api.get('/api/zadania'),
        ]);

        setKontakty(kontRes.data || []);
        setTransakcje(transRes.data || []);
        setZadania(zadRes.data || []);
      } catch (e) {
        console.error('Błąd ładowania danych do dashboardu:', e);
        setError('Nie udało się załadować danych do panelu głównego.');
      }
    };

    loadAll();
  }, []);

  const stats = useMemo(() => {
    const totalContacts = kontakty.length;
    const totalTransactions = transakcje.length;
    const totalTasks = zadania.length;
    const pendingTasks = zadania.filter((z) => z.status !== 'wykonane').length;

    let income = 0;
    let expense = 0;

    for (const t of transakcje) {
      const kw = Number(t.kwota) || 0;
      if (t.rodzaj === 'zarobek') income += kw;
      if (t.rodzaj === 'wydatek') expense += kw;
    }

    return { totalContacts, totalTransactions, totalTasks, pendingTasks, income, expense };
  }, [kontakty, transakcje, zadania]);

  const chartData = useMemo(() => {
    if (!transakcje.length) return null;

    const map = new Map(); // key: '2025-06', value: { income, expense }

    for (const t of transakcje) {
      const dateStr = t.data_dodania || t.created_at;
      if (!dateStr) continue;
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) continue;

      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map.has(key)) map.set(key, { income: 0, expense: 0 });

      const kw = Number(t.kwota) || 0;
      const bucket = map.get(key);
      if (t.rodzaj === 'zarobek') bucket.income += kw;
      if (t.rodzaj === 'wydatek') bucket.expense += kw;
    }

    const sortedKeys = Array.from(map.keys()).sort();
    const lastKeys = sortedKeys.slice(-6);

    const labels = lastKeys.map((k) => {
      const [year, month] = k.split('-');
      return `${month}.${year}`;
    });

    const incomeData = lastKeys.map((k) => map.get(k).income);
    const expenseData = lastKeys.map((k) => map.get(k).expense);

    return {
      labels,
      datasets: [
        {
          label: 'Zarobek',
          data: incomeData,
          borderColor: 'rgba(46, 125, 50, 1)',
          backgroundColor: 'rgba(46, 125, 50, 0.2)',
          tension: 0.3,
        },
        {
          label: 'Wydatek',
          data: expenseData,
          borderColor: 'rgba(198, 40, 40, 1)',
          backgroundColor: 'rgba(198, 40, 40, 0.16)',
          tension: 0.3,
        },
      ],
    };
  }, [transakcje]);

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      tooltip: { mode: 'index', intersect: false },
    },
    interaction: { mode: 'index', intersect: false },
    scales: {
      y: {
        ticks: { callback: (value) => `${value} zł` },
      },
    },
  };

  const formatCurrency = (value) =>
    new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency: 'PLN',
      maximumFractionDigits: 2,
    }).format(value || 0);

  const recentTransactions = useMemo(
    () =>
      [...transakcje]
        .sort((a, b) => new Date(b.data_dodania || b.created_at) - new Date(a.data_dodania || a.created_at))
        .slice(0, 5),
    [transakcje]
  );

  // ✅ Стиль KPI-карт як на інших вкладках
  const kpiCardSx = {
    p: 2.5,
    borderRadius: 3,
    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
    display: 'flex',
    alignItems: 'center',
    gap: 2,
  };

  const iconBubbleSx = (bg, color) => ({
    width: 42,
    height: 42,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    bgcolor: bg,
    color,
    flexShrink: 0,
  });

  return (
    <Box
      sx={{
        background: 'linear-gradient(180deg, #f0f4ff 0%, #f5f5f5 40%)',
        minHeight: '100vh',
        py: 3,
      }}
    >
      <Container maxWidth="lg">
        {/* nagłówek */}
        <Box mb={3} display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h4" component="h1">
              Panel główny
            </Typography>
            <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
              Podsumowanie kontaktów, transakcji i zadań w Twoim CRM.
            </Typography>
          </Box>
        </Box>

        {error && (
          <Paper sx={{ mb: 3, p: 2, borderRadius: 3, bgcolor: '#ffebee' }}>
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          </Paper>
        )}

        {/* ✅ KPI cards (jak w innych zakładkach) */}
        <Grid container spacing={2} mb={3}>
          <Grid item xs={12} sm={6} md={3}>
            <Paper
              sx={{
                ...kpiCardSx,
                background: 'linear-gradient(135deg, #dcfce7 0%, #ffffff 60%)',
              }}
            >
              <Box sx={iconBubbleSx('#bbf7d0', '#15803d')}>
                <ContactsIcon />
              </Box>
              <Box>
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>Łącznie kontaktów</Typography>
                <Typography sx={{ fontSize: 26, fontWeight: 700 }}>{stats.totalContacts}</Typography>
                <Typography sx={{ fontSize: 12, opacity: 0.6 }}>Wszyscy klienci w CRM</Typography>
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper
              sx={{
                ...kpiCardSx,
                background: 'linear-gradient(135deg, #e0f2fe 0%, #ffffff 60%)',
              }}
            >
              <Box sx={iconBubbleSx('#bfdbfe', '#1d4ed8')}>
                <PaidIcon />
              </Box>
              <Box>
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>Zarobek (suma)</Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{formatCurrency(stats.income)}</Typography>
                <Typography sx={{ fontSize: 12, opacity: 0.6 }}>Łączne przychody</Typography>
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper
              sx={{
                ...kpiCardSx,
                background: 'linear-gradient(135deg, #ffe4e6 0%, #ffffff 60%)',
              }}
            >
              <Box sx={iconBubbleSx('#fecdd3', '#be123c')}>
                <PaidIcon />
              </Box>
              <Box>
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>Wydatek (suma)</Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{formatCurrency(stats.expense)}</Typography>
                <Typography sx={{ fontSize: 12, opacity: 0.6 }}>Łączne koszty</Typography>
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Paper
              sx={{
                ...kpiCardSx,
                background: 'linear-gradient(135deg, #fff7e6 0%, #ffffff 60%)',
              }}
            >
              <Box sx={iconBubbleSx('#ffedd5', '#c05621')}>
                {stats.pendingTasks > 0 ? <PendingActionsIcon /> : <AssignmentTurnedInIcon />}
              </Box>
              <Box>
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                  Zadania (oczekujące / wszystkie)
                </Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 800 }}>
                  {stats.pendingTasks} / {stats.totalTasks}
                </Typography>
                <Typography sx={{ fontSize: 12, opacity: 0.6 }}>Status realizacji</Typography>
              </Box>
            </Paper>
          </Grid>
        </Grid>

        {/* wykres + ostatnie transakcje */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 2, borderRadius: 3, boxShadow: '0 2px 10px rgba(0,0,0,0.05)', height: '100%' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Przepływy finansowe (ostatnie miesiące)
              </Typography>
              {chartData && chartData.labels.length > 0 ? (
                <Line data={chartData} options={chartOptions} />
              ) : (
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                  Brak danych transakcji do wyświetlenia wykresu.
                </Typography>
              )}
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2, borderRadius: 3, boxShadow: '0 2px 10px rgba(0,0,0,0.05)', height: '100%' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Ostatnie transakcje
              </Typography>

              {recentTransactions.length === 0 ? (
                <Typography sx={{ fontSize: 13, opacity: 0.7 }}>Brak transakcji do wyświetlenia.</Typography>
              ) : (
                <List dense>
                  {recentTransactions.map((t) => (
                    <ListItem key={t.id} sx={{ px: 0 }}>
                      <ListItemText
                        primary={t.tytul || t.opis}
                        secondary={(t.data_dodania || t.created_at || '').slice(0, 10)}
                      />
                      <ListItemSecondaryAction>
                        <Typography sx={{ fontSize: 13, fontWeight: 600, mr: 1 }}>
                          {Number(t.kwota).toFixed(2)} zł
                        </Typography>
                        <Chip
                          label={t.rodzaj}
                          size="small"
                          color={t.rodzaj === 'zarobek' ? 'success' : 'error'}
                        />
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};

export default HomePage;
