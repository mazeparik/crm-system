// src/pages/TasksPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  Container,
  Typography,
  TextField,
  Select,
  MenuItem,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  InputLabel,
  FormControl,
  Box,
  Paper,
  Alert,
  Chip,
  Collapse,
  Stack,
} from '@mui/material';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';
import AssignmentIcon from '@mui/icons-material/Assignment';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import api from '../api';
import { getCurrentUser } from '../utils/auth';

// ten sam kolor statusów jak wcześniej
const statusColor = (s) =>
  s === 'wykonane' ? 'success' : s === 'oczekujące' ? 'warning' : 'default';

const formatDate = (d) => (d ? String(d).slice(0, 10) : '');

const TasksPage = () => {
  const [zadania, setZadania] = useState([]);      // LISTA PO FILTRACH (widok)
  const [allZadania, setAllZadania] = useState([]); // pełna lista z bazy
  const [kontakty, setKontakty] = useState([]);
  const [errMsg, setErrMsg] = useState('');
  const role = localStorage.getItem('userRole');
const isAdmin = role === 'admin';

  // FORM (Tytuł – trzymamy jako tytul, ale wysyłamy też jako "opis" dla zgodności)
  const [form, setForm] = useState({
    tytul: '',
    status: 'oczekujące',
    data_wykonania: '',
    kontakt_id: '',
  });
  const [trybEdycji, setTrybEdycji] = useState(false);
  const [edytowaneId, setEdytowaneId] = useState(null);

  // filtry (bez q — uproszczona wersja, ale można łatwo dodać)
  const [filtr, setFiltr] = useState({
    od: '',
    do: '',
    status: 'wszystkie',   // wszystkie | oczekujące | wykonane
    kontakt_id: 'wszyscy', // wszyscy | <id>
  });

  const [pokazFiltry, setPokazFiltry] = useState(false);

  // ---------- ŁADOWANIE DANYCH ----------

  const applyFilterLogic = (rows, filtr) => {
    const { od, do: do_, status, kontakt_id } = filtr;
    return (rows || []).filter((z) => {
      const okStatus = status === 'wszystkie' || z.status === status;
      const okKontakt =
        kontakt_id === 'wszyscy' ||
        String(z.kontakt_id) === String(kontakt_id);

      const d = formatDate(z.data_wykonania);
      const okOd = !od || (d && d >= od);
      const okDo = !do_ || (d && d <= do_);

      return okStatus && okKontakt && okOd && okDo;
    });
  };

  const loadAll = async () => {
    try {
      const [z, k] = await Promise.all([
        api.get('/api/zadania'),
        api.get('/api/kontakty'),
      ]);
      const rows = z.data || [];
      setAllZadania(rows);
      setZadania(applyFilterLogic(rows, filtr));
      setKontakty(k.data || []);
    } catch (e) {
      console.error('Błąd ładowania (zadania/kontakty):', e);
      setErrMsg('Nie udało się załadować danych.');
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyFilters = () => {
    setZadania(applyFilterLogic(allZadania, filtr));
  };

  const clearFilters = () => {
    const reset = {
      od: '',
      do: '',
      status: 'wszystkie',
      kontakt_id: 'wszyscy',
    };
    setFiltr(reset);
    setZadania(applyFilterLogic(allZadania, reset));
  };

  // ---------- FORMULARZ ----------

  const resetForm = () => {
    setForm({
      tytul: '',
      status: 'oczekujące',
      data_wykonania: '',
      kontakt_id: '',
    });
    setTrybEdycji(false);
    setEdytowaneId(null);
    setErrMsg('');
  };

  const handleSubmit = async () => {
    setErrMsg('');
    const payloadTytul = (form.tytul || '').trim();

    if (!payloadTytul || !form.data_wykonania) {
      setErrMsg('Uzupełnij: Tytuł oraz Datę wykonania.');
      return;
    }

    // kompatybilność: wysyłamy i tytul, i opis
    const payload = {
      tytul: payloadTytul,
      opis: payloadTytul,
      status: form.status || 'oczekujące',
      data_wykonania: form.data_wykonania,
      kontakt_id: form.kontakt_id || null,
    };

    try {
      if (trybEdycji) {
        await api.put(`/api/zadania/${edytowaneId}`, payload);
      } else {
        await api.post('/api/zadania', payload);
      }
      await loadAll();
      resetForm();
    } catch (e) {
      console.error('Błąd zapisu zadania:', e);
      setErrMsg('Nie udało się zapisać zadania.');
    }
  };

  const handleEdit = (z) => {
    setTrybEdycji(true);
    setEdytowaneId(z.id);
    setForm({
      tytul: z.tytul || z.opis || '',
      status: z.status || 'oczekujące',
      data_wykonania: formatDate(z.data_wykonania),
      kontakt_id: z.kontakt_id || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Usunąć zadanie?')) return;
    try {
      await api.delete(`/api/zadania/${id}`);
      await loadAll();
    } catch (e) {
      console.error('Błąd usuwania zadania:', e);
      setErrMsg('Nie udało się usunąć zadania.');
    }
  };

  // ---------- PODSUMOWANIA (JAK W STARYM KODZIE) ----------

  // summary – liczone z ZADANIA (czyli z aktualnego widoku po filtrach),
  // tak jak w starym TasksPage
  const summary = useMemo(() => {
    const total = zadania.length;
    const ocz = zadania.filter((z) => z.status === 'oczekujące').length;
    const wyk = zadania.filter((z) => z.status === 'wykonane').length;
    return { total, ocz, wyk };
  }, [zadania]);

  const totalTasks = zadania.length;
const oczekujaceCount = zadania.filter(
  (z) => z.status === 'oczekujące' || z.status === 'oczekujace'
).length;
const wykonaneCount = zadania.filter((z) => z.status === 'wykonane').length;

  return (
    <Box
    sx={{
      background: 'linear-gradient(180deg, #f0f4ff 0%, #f5f5f5 40%)',
      minHeight: '100vh',
      py: 3,
    }}
  >
    <Container>
      {/* nagłówek + przycisk filtry */}
      <Box
        mb={2}
        mt={1}
        display="flex"
        justifyContent="space-between"
        alignItems="center"
      >
        <Typography variant="h4" component="h1">
          Zadania
        </Typography>

        <Button
          variant="outlined"
          onClick={() => setPokazFiltry((prev) => !prev)}
          startIcon={pokazFiltry ? <FilterAltOffIcon /> : <FilterAltIcon />}
        >
          {pokazFiltry ? 'Ukryj filtry' : 'Pokaż filtry'}
        </Button>
      </Box>

      {/* KARTY PODSUMOWANIA – skopiowane stylistycznie ze starego kodu */}
      <Box
  mb={3}
  display="grid"
  gridTemplateColumns={{ xs: '1fr', md: 'repeat(3, 1fr)' }}
  gap={2}
>
  {/* Wszystkie */}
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
        bgcolor: '#e0edff',
        color: '#1d4ed8',
      }}
    >
      <AssignmentIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Wszystkie
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {totalTasks}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Liczba wszystkich zadań
      </Typography>
    </Box>
  </Paper>

  {/* Oczekujące */}
  <Paper
    sx={{
      p: 2.5,
      borderRadius: 3,
      boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
      display: 'flex',
      alignItems: 'center',
      gap: 2,
      background: 'linear-gradient(135deg, #fff4e6 0%, #ffffff 60%)',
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
        bgcolor: '#ffe2bf',
        color: '#c05621',
      }}
    >
      <HourglassBottomIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Oczekujące
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {oczekujaceCount}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Zadania w toku / do zrobienia
      </Typography>
    </Box>
  </Paper>

  {/* Wykonane */}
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
      <TaskAltIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Wykonane
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {wykonaneCount}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Zadania zakończone
      </Typography>
    </Box>
  </Paper>
</Box>

      {errMsg && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {errMsg}
        </Alert>
      )}

      {/* FILTRY – тепер у Collapse */}
      <Collapse in={pokazFiltry}>
        <Paper sx={{ p: 2, mb: 2 }}>
          <Box display="flex" gap={2} flexWrap="wrap">
            <TextField
              label="Termin od"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filtr.od}
              onChange={(e) =>
                setFiltr((f) => ({ ...f, od: e.target.value }))
              }
            />
            <TextField
              label="Termin do"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filtr.do}
              onChange={(e) =>
                setFiltr((f) => ({ ...f, do: e.target.value }))
              }
            />

            <FormControl sx={{ minWidth: 180 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={filtr.status}
                onChange={(e) =>
                  setFiltr((f) => ({ ...f, status: e.target.value }))
                }
              >
                <MenuItem value="wszystkie">Wszystkie</MenuItem>
                <MenuItem value="oczekujące">Oczekujące</MenuItem>
                <MenuItem value="wykonane">Wykonane</MenuItem>
              </Select>
            </FormControl>

            <FormControl sx={{ minWidth: 220 }}>
              <InputLabel>Kontakt</InputLabel>
              <Select
                label="Kontakt"
                value={filtr.kontakt_id}
                onChange={(e) =>
                  setFiltr((f) => ({ ...f, kontakt_id: e.target.value }))
                }
              >
                <MenuItem value="wszyscy">Wszyscy</MenuItem>
                {kontakty.map((k) => (
                  <MenuItem key={k.id} value={k.id}>
                    {k.imie_nazwisko}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button variant="outlined" onClick={applyFilters}>
              Zastosuj filtry
            </Button>
            <Button onClick={clearFilters}>Wyczyść</Button>
          </Box>
        </Paper>
      </Collapse>

      {/* FORMULARZ – tytuł, data, status, kontakt */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" gap={2} flexWrap="wrap">
          <TextField
            label="Tytuł"
            value={form.tytul}
            onChange={(e) =>
              setForm((f) => ({ ...f, tytul: e.target.value }))
            }
            sx={{ minWidth: 260 }}
          />
          <TextField
            label="Data wykonania"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.data_wykonania}
            onChange={(e) =>
              setForm((f) => ({ ...f, data_wykonania: e.target.value }))
            }
          />
          <FormControl sx={{ minWidth: 180 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={form.status}
              label="Status"
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value }))
              }
            >
              <MenuItem value="oczekujące">Oczekujące</MenuItem>
              <MenuItem value="wykonane">Wykonane</MenuItem>
            </Select>
          </FormControl>
          <FormControl sx={{ minWidth: 220 }}>
            <InputLabel>Kontakt</InputLabel>
            <Select
              value={form.kontakt_id}
              label="Kontakt"
              onChange={(e) =>
                setForm((f) => ({ ...f, kontakt_id: e.target.value }))
              }
            >
              <MenuItem value="">Brak</MenuItem>
              {kontakty.map((k) => (
                <MenuItem key={k.id} value={k.id}>
                  {k.imie_nazwisko}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button variant="contained" onClick={handleSubmit}>
            {trybEdycji ? 'Zapisz zmiany' : 'Dodaj'}
          </Button>
          {trybEdycji && (
            <Button onClick={resetForm}>Anuluj edycję</Button>
          )}
        </Box>
      </Paper>

      {/* TABELА – już w nowym formacie */}
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Tytuł</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Data wykonania</TableCell>
            <TableCell>Utworzono</TableCell>
            <TableCell>Kontakt</TableCell>
            <TableCell>Akcje</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {zadania.map((z) => (
            <TableRow key={z.id}
            sx={{
        '&:hover': {
          backgroundColor: '#eef5ff',
          cursor: 'pointer'
        },
        transition: 'background-color 0.15s ease-in-out',
      }}
      >
              <TableCell>{z.tytul || z.opis}</TableCell>
              <TableCell>
                <Chip
                  size="small"
                  color={statusColor(z.status)}
                  label={z.status}
                />
              </TableCell>
              <TableCell>{formatDate(z.data_wykonania)}</TableCell>
              <TableCell>{formatDate(z.created_at)}</TableCell>
              <TableCell>
                {z.imie_nazwisko || (z.kontakt_id && `ID: ${z.kontakt_id}`) || '-'}
              </TableCell>
              <TableCell>
                <Button onClick={() => handleEdit(z)} size="small">
                  Edytuj
                </Button>
                {isAdmin && (
                <Button
                  onClick={() => handleDelete(z.id)}
                  size="small"
                  color="error"
                >
                  Usuń
                </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
          {zadania.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} style={{ opacity: 0.6, textAlign: 'center' }}>
                Brak wyników dla wybranych filtrów
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Container>
    </Box>
  );
};

export default TasksPage;
