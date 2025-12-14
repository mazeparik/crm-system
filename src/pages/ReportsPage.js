// src/pages/ReportsPage.js
import React, { useEffect, useState } from 'react';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PaidIcon from '@mui/icons-material/Paid';
import PlaylistAddCheckCircleIcon from '@mui/icons-material/PlaylistAddCheckCircle';
import ChecklistIcon from '@mui/icons-material/Checklist';

import {
  Container,
  Typography,
  Box,
  Paper,
  TextField,
  Button,
  Divider,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
} from '@mui/material';

import api from '../api';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

// wykresy po osi X
const xLabelByTryb = (tryb) =>
  tryb === 'dzienne' ? 'Dzień' : tryb === 'miesieczne' ? 'Miesiąc' : 'Rok';

const titleByTyp = (typ) => (typ === 'wydatki' ? 'Wydatki' : 'Przychody');

const formatPLN = (v) =>
  typeof v === 'number'
    ? v.toLocaleString('pl-PL', {
        style: 'currency',
        currency: 'PLN',
        maximumFractionDigits: 2,
      })
    : v;

// domyślny zakres ostatnich 30 dni
const last30 = () => {
  const d = new Date();
  const to = d.toISOString().slice(0, 10);
  d.setDate(d.getDate() - 29);
  const from = d.toISOString().slice(0, 10);
  return { from, to };
};

const ReportsPage = () => {
  // typ danych do wykresu
  const [typ, setTyp] = useState('zarobki'); 
  const [tryb, setTryb] = useState('miesieczne'); 
  const [rok, setRok] = useState(new Date().getFullYear());
  const [zakres, setZakres] = useState({ od: '', do: '' });

  const [labels, setLabels] = useState([]);
  const [series, setSeries] = useState([]);
  const [errMsg, setErrMsg] = useState('');

  // loading tylko dla wykresu 
  const [loading, setLoading] = useState(false);

  // dane finansowe / statusy
  const [sumaZarobki, setSumaZarobki] = useState(0);
  const [sumaWydatki, setSumaWydatki] = useState(0);
  const [transactionsStatus, setTransactionsStatus] = useState({ ocz: 0, zreal: 0 });
  const [taskStatus, setTaskStatus] = useState({ ocz: 0, wyk: 0 });

  const sumaBilans = sumaZarobki - sumaWydatki;

  // KPI karty
  const incomeSum = sumaZarobki;
  const expenseSum = sumaWydatki;
  const balance = sumaBilans;

  const totalTransactionsAmount = incomeSum + expenseSum;
  const transactionsCount = transactionsStatus.ocz + transactionsStatus.zreal;
  const tasksCount = taskStatus.ocz + taskStatus.wyk;

  // Dane DO KPI
  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [transRes, tasksRes] = await Promise.all([
          api.get('/api/transakcje'),
          api.get('/api/zadania'),
        ]);

        // Transakcje
        const transRows = transRes.data || [];
        let zar = 0;
        let wyd = 0;
        let oczTrans = 0;
        let zrealTrans = 0;

        for (const t of transRows) {
          const kw = parseFloat(t.kwota);
          if (Number.isFinite(kw)) {
            if (t.rodzaj === 'zarobek') zar += kw;
            else if (t.rodzaj === 'wydatek') wyd += kw;
          }

          const s = (t.status || '').toLowerCase();
          if (s.startsWith('oczek')) oczTrans += 1;
          else if (s.startsWith('zreal')) zrealTrans += 1;
        }

        setSumaZarobki(zar);
        setSumaWydatki(wyd);
        setTransactionsStatus({ ocz: oczTrans, zreal: zrealTrans });

        // Zadania
        const taskRows = tasksRes.data || [];
        let oczTask = 0;
        let wykTask = 0;

        for (const z of taskRows) {
          const s = (z.status || '').toLowerCase();
          if (s.startsWith('oczek')) oczTask += 1;
          else if (s.startsWith('wykon')) wykTask += 1;
        }

        setTaskStatus({ ocz: oczTask, wyk: wykTask });
      } catch (error) {
        setSumaZarobki(0);
        setSumaWydatki(0);
        setTransactionsStatus({ ocz: 0, zreal: 0 });
        setTaskStatus({ ocz: 0, wyk: 0 });
      }
    };

    fetchAll();
  }, []);

  // Ładowanie danych do wykresu
  const loadAgg = () => {
    setErrMsg('');
    setLoading(true);

    const params = { tryb, typ };

    if (tryb === 'dzienne') {
      const { from, to } =
        zakres.od && zakres.do ? { from: zakres.od, to: zakres.do } : last30();
      params.od = from;
      params.do = to;
    } else if (tryb === 'miesieczne') {
      if (zakres.od && zakres.do) {
        params.od = zakres.od;
        params.do = zakres.do;
      } else {
        params.rok = rok;
      }
    }
    // roczne 

    api
      .get('/api/transakcje/agregacja', { params })
      .then((res) => {
        const p = res.data || {};
        setLabels(Array.isArray(p.labels) ? p.labels : []);
        setSeries(Array.isArray(p.data) ? p.data : []);
      })
      .catch(() => {
        setLabels([]);
        setSeries([]);
        setErrMsg('Nie udało się pobrać danych do wykresu.');
      })
      .finally(() => setLoading(false));
  };

  // przeładowanie przy zmianie typ/tryb/rok
  useEffect(() => {
    loadAgg();
  }, [typ, tryb, rok]);

  // Konfiguracja wykresu
  const chartTitle = `${titleByTyp(typ)} — ${xLabelByTryb(tryb).toLowerCase()}`;

  const color = typ === 'wydatki' ? '#d32f2f' : '#2e7d32';

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { display: true },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = ctx.parsed.y ?? 0;
            return `${ctx.dataset.label}: ${formatPLN(v)}`;
          },
        },
      },
      title: {
        display: true,
        text: chartTitle,
      },
    },
    scales: {
      x: { title: { display: true, text: xLabelByTryb(tryb) } },
      y: {
        beginAtZero: true,
        title: { display: true, text: 'Suma (PLN)' },
      },
    },
  };

  const datasetLabel = tryb === 'roczne' ? `${titleByTyp(typ)} roczne` : 'Suma (PLN)';

  const barData = {
    labels,
    datasets: [
      {
        label: datasetLabel,
        data: series,
        backgroundColor: color,
        borderRadius: 6,
        maxBarThickness: 60,
      },
    ],
  };

  const lineData = {
    labels,
    datasets: [
      {
        label: datasetLabel,
        data: series,
        borderColor: color,
        backgroundColor: `${color}33`,
        tension: 0.3,
        pointRadius: 4,
        fill: true,
      },
    ],
  };

  return (
    <Box
      sx={{
        background: 'linear-gradient(180deg, #f0f4ff 0%, #f5f5f5 40%)',
        minHeight: '100vh',
        py: 3,
      }}
    >
      <Container>
        {/* Tytuł */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="h4">Raporty</Typography>
        </Box>

        {/* KPI karty */}
        <Box
          mb={3}
          display="grid"
          gridTemplateColumns={{ xs: '1fr', md: 'repeat(4, 1fr)' }}
          gap={2}
        >
          {/* Łączny bilans */}
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 3,
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              background: 'linear-gradient(135deg, #dcfce7 0%, #ffffff 60%)',
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#bbf7d0',
                color: '#15803d',
              }}
            >
              <AccountBalanceWalletIcon />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>Łączny bilans</Typography>
              <Typography sx={{ fontSize: 24, fontWeight: 700 }}>
                {balance.toFixed(2)} zł
              </Typography>
              <Typography sx={{ fontSize: 12, opacity: 0.7 }}>
                Zarobki: {incomeSum.toFixed(2)} zł • Wydatki: {expenseSum.toFixed(2)} zł
              </Typography>
            </Box>
          </Paper>

          {/* Suma wszystkich transakcji */}
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 3,
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              background: 'linear-gradient(135deg, #eef2ff 0%, #ffffff 60%)',
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#e0e7ff',
                color: '#1d4ed8',
              }}
            >
              <PaidIcon />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                Suma wszystkich transakcji
              </Typography>
              <Typography sx={{ fontSize: 24, fontWeight: 700 }}>
                {totalTransactionsAmount.toFixed(2)} zł
              </Typography>
              <Typography sx={{ fontSize: 12, opacity: 0.7 }}>
                Suma przychodów i wydatków
              </Typography>
            </Box>
          </Paper>

          {/* Transakcje według statusu */}
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 3,
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              background: 'linear-gradient(135deg, #fff7e6 0%, #ffffff 60%)',
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#ffedd5',
                color: '#c05621',
              }}
            >
              <PlaylistAddCheckCircleIcon />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                Transakcje według statusu
              </Typography>
              <Typography sx={{ fontSize: 24, fontWeight: 700 }}>
                {transactionsCount}
              </Typography>
              <Typography sx={{ fontSize: 12, opacity: 0.7 }}>
                oczekująca: {transactionsStatus.ocz} • zrealizowana: {transactionsStatus.zreal}
              </Typography>
            </Box>
          </Paper>

          {/* Zadania według statusu */}
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 3,
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              background: 'linear-gradient(135deg, #e0f2fe 0%, #ffffff 60%)',
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#bfdbfe',
                color: '#1d4ed8',
              }}
            >
              <ChecklistIcon />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                Zadania według statusu
              </Typography>
              <Typography sx={{ fontSize: 24, fontWeight: 700 }}>{tasksCount}</Typography>
              <Typography sx={{ fontSize: 12, opacity: 0.7 }}>
                oczekujące: {taskStatus.ocz} • wykonane: {taskStatus.wyk}
              </Typography>
            </Box>
          </Paper>
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Sterowanie wykresem */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            mb: 2,
            flexWrap: 'wrap',
          }}
        >
          <FormControl size="small">
            <InputLabel id="typ-label">Typ</InputLabel>
            <Select
              labelId="typ-label"
              label="Typ"
              value={typ}
              onChange={(e) => setTyp(e.target.value)}
            >
              <MenuItem value="zarobki">Zarobki</MenuItem>
              <MenuItem value="wydatki">Wydatki</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small">
            <InputLabel id="tryb-label">Skala czasu</InputLabel>
            <Select
              labelId="tryb-label"
              label="Skala czasu"
              value={tryb}
              onChange={(e) => setTryb(e.target.value)}
            >
              <MenuItem value="dzienne">Dziennie</MenuItem>
              <MenuItem value="miesieczne">Miesięcznie</MenuItem>
              <MenuItem value="roczne">Rocznie</MenuItem>
            </Select>
          </FormControl>

          {tryb === 'miesieczne' && !zakres.od && !zakres.do && (
            <TextField
              label="Rok"
              type="number"
              size="small"
              value={rok}
              onChange={(e) => setRok(Number(e.target.value))}
              sx={{ width: 120 }}
              InputLabelProps={{ shrink: true }}
            />
          )}

          {tryb !== 'roczne' && (
            <>
              <TextField
                label="Od"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                value={zakres.od}
                onChange={(e) => setZakres((z) => ({ ...z, od: e.target.value }))}
              />
              <TextField
                label="Do"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                value={zakres.do}
                onChange={(e) => setZakres((z) => ({ ...z, do: e.target.value }))}
              />
              <Button variant="outlined" onClick={loadAgg}>
                Pokaż
              </Button>
            </>
          )}
        </Box>

        {errMsg && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {errMsg}
          </Alert>
        )}

        {/* Wykres */}
        <Box
          sx={{
            maxWidth: 980,
            minHeight: 320,
            display: 'grid',
            placeItems: 'center',
            mb: 4,
          }}
        >
          {loading ? (
            <CircularProgress />
          ) : labels.length === 0 ? (
            <Typography sx={{ opacity: 0.7, py: 6 }}>
              Brak danych dla wybranych filtrów.
            </Typography>
          ) : tryb === 'dzienne' ? (
            <Line data={lineData} options={chartOptions} />
          ) : (
            <Bar data={barData} options={chartOptions} />
          )}
        </Box>
      </Container>
    </Box>
  );
};

export default ReportsPage;
