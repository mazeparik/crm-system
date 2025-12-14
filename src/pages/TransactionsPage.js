// src/pages/TransactionsPage.js
import React, { useEffect, useMemo, useState, useRef } from 'react';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloseIcon from '@mui/icons-material/Close';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import MoneyOffCsredIcon from '@mui/icons-material/MoneyOffCsred';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import {
  Container,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Button,
  TextField,
  Box,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  Alert,
  Collapse,
  Chip,
  Paper,
  IconButton,
  Tooltip,
} from '@mui/material';
import api from '../api';
import { getCurrentUser } from '../utils/auth';


const formatPLN = (v) =>
  Number(v || 0).toLocaleString('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    maximumFractionDigits: 2,
  });

const TransactionsPage = () => {
  const [transakcje, setTransakcje] = useState([]);
  const [kontakty, setKontakty] = useState([]);
  const [pokazFiltry, setPokazFiltry] = useState(false);
  const role = localStorage.getItem('userRole');
const isAdmin = role === 'admin';

  const [filtr, setFiltr] = useState({
    od: '',
    do: '',
    status: 'wszystkie', // wszystkie | oczekująca | zrealizowana | anulowana
    rodzaj: 'wszystkie', // wszystkie | zarobek | wydatek
    kontakt_id: 'wszyscy', // wszyscy | <id>
  });

  const [formularz, setFormularz] = useState({
    opis: '',
    kwota: '',
    status: 'oczekująca',
    kontakt_id: '',
    rodzaj: 'zarobek',
    data_dodania: '',
  });

  const [trybEdycji, setTrybEdycji] = useState(false);
  const [edytowanaId, setEdytowanaId] = useState(null);
  const [errMsg, setErrMsg] = useState('');

  // pliki: { [transakcjaId]: [ {id, original_name, url,...}, ... ] }
  const [pliki, setPliki] = useState({});
  const [uploadingId, setUploadingId] = useState(null);

  // === startowe ładowanie danych ===
  useEffect(() => {
    const load = async () => {
      try {
        const [k, t] = await Promise.all([
          api.get('/api/kontakty'),
          api.get('/api/transakcje'),
        ]);

        setKontakty(k.data || []);
        setTransakcje(t.data || []);
      } catch (e) {
        console.error('Błąd ładowania (kontakty/transakcje):', e);
        setErrMsg('Nie udało się załadować danych.');
      }
    };
    load();
  }, []);

  const handleExportTransakcje = () => {
    const base = api.defaults.baseURL || 'http://localhost:5000';
    const url = `${base}/api/transakcje/export/csv`;
    window.open(url, '_blank');
  };

  // === filtrowana lista (po stronie klienta) ===
  const widok = useMemo(() => {
    let rows = [...transakcje];

    if (filtr.od) {
      rows = rows.filter((r) => (r.data_dodania || '').slice(0, 10) >= filtr.od);
    }
    if (filtr.do) {
      rows = rows.filter((r) => (r.data_dodania || '').slice(0, 10) <= filtr.do);
    }

    if (filtr.status !== 'wszystkie') {
      rows = rows.filter((r) => r.status === filtr.status);
    }
    if (filtr.rodzaj !== 'wszystkie') {
      rows = rows.filter((r) => r.rodzaj === filtr.rodzaj);
    }
    if (filtr.kontakt_id !== 'wszyscy') {
      rows = rows.filter(
        (r) => String(r.kontakt_id) === String(filtr.kontakt_id)
      );
    }

    return rows;
  }, [transakcje, filtr]);

  // === suma bieżącej listy (zarobki / wydatki / bilans) ===
  const { sumaZarobek, sumaWydatek, bilans } = useMemo(() => {
    let zar = 0;
    let wyd = 0;
    for (const t of widok) {
      const kw = parseFloat(t.kwota);
      if (!Number.isFinite(kw)) continue;
      if (t.rodzaj === 'zarobek') zar += kw;
      else if (t.rodzaj === 'wydatek') wyd += kw;
    }
    return { sumaZarobek: zar, sumaWydatek: wyd, bilans: zar - wyd };
  }, [widok]);

  // === formularz ===
  const resetujFormularz = () => {
    setFormularz({
      opis: '',
      kwota: '',
      status: 'oczekująca',
      kontakt_id: '',
      rodzaj: 'zarobek',
      data_dodania: '',
    });
    setTrybEdycji(false);
    setEdytowanaId(null);
  };

  const zapiszTransakcje = async () => {
    setErrMsg('');
    const { opis, kwota, status, kontakt_id, rodzaj, data_dodania } =
      formularz;

    if (!opis || !kwota || !status || !kontakt_id) {
      setErrMsg('Uzupełnij opis, kwotę, status i kontakt.');
      return;
    }

    const payload = {
      opis: opis.trim(),
      kwota: Math.abs(Number(kwota)),
      status,
      kontakt_id: Number(kontakt_id),
      rodzaj: rodzaj === 'wydatek' ? 'wydatek' : 'zarobek',
      ...(data_dodania ? { data_dodania } : {}),
    };

    try {
      if (trybEdycji) {
        await api.put(`/api/transakcje/${edytowanaId}`, payload);
        setTransakcje((prev) =>
          prev.map((t) =>
            t.id === edytowanaId
              ? {
                  ...t,
                  ...payload,
                  tytul: payload.opis,
                }
              : t
          )
        );
      } else {
        const { data } = await api.post('/api/transakcje', payload);
        setTransakcje((prev) => [data, ...prev]);
      }

      resetujFormularz();
    } catch (e) {
      console.error('Błąd zapisu transakcji:', e);
      setErrMsg('Nie udało się zapisać transakcji.');
    }
  };

  const ustawEdycje = (t) => {
    setTrybEdycji(true);
    setEdytowanaId(t.id);
    setFormularz({
      opis: t.tytul || t.opis || '',
      kwota: String(t.kwota ?? ''),
      status: t.status || 'oczekująca',
      kontakt_id: t.kontakt_id ? String(t.kontakt_id) : '',
      rodzaj: t.rodzaj || 'zarobek',
      data_dodania: (t.data_dodania || '').slice(0, 10),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const usunTransakcje = async (id) => {
    if (!window.confirm('Usunąć transakcję?')) return;
    try {
      await api.delete(`/api/transakcje/${id}`);
      setTransakcje((prev) => prev.filter((t) => t.id !== id));
    } catch (e) {
      console.error('Błąd usuwania transakcji:', e);
      setErrMsg('Nie udało się usunąć transakcji.');
    }
  };

  // === pliki ===
  const zaladujPliki = async (transakcjaId) => {
    try {
      const { data } = await api.get(`/api/transakcje/${transakcjaId}/pliki`);
      setPliki((prev) => ({ ...prev, [transakcjaId]: data || [] }));
    } catch (e) {
      console.error('Błąd ładowania plików:', e);
    }
  };

  const uploadPlik = async (transakcjaId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      setUploadingId(transakcjaId);
      await api.post(`/api/transakcje/${transakcjaId}/plik`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await zaladujPliki(transakcjaId);
    } catch (e) {
      console.error('Błąd wysyłania pliku:', e);
      alert('Nie udało się dodać pliku.');
    } finally {
      setUploadingId(null);
    }
  };

  const fileInputRef = useRef(null);

  const deletePlik = async (fileId, transakcjaId) => {
  if (!window.confirm('Usunąć ten plik?')) return;
  try {
    await api.delete(`/api/transakcje/pliki/${fileId}`);
    setPliki((prev) => ({
      ...prev,
      [transakcjaId]: (prev[transakcjaId] || []).filter(
        (p) => p.id !== fileId
      ),
    }));
  } catch (e) {
    console.error('Błąd usuwania pliku:', e);
    alert('Nie udało się usunąć pliku.');
  }
};

  // pomocnicze
  const statusChipColor = (status) => {
    switch (status) {
      case 'zrealizowana':
        return 'success';
      case 'anulowana':
        return 'default';
      default:
        return 'warning';
    }
  };

 const handleImportTransakcje = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      alert('Plik CSV jest pusty lub zawiera tylko nagłówek.');
      return;
    }

    // zakładamy format z eksportu:
    // Tytuł;Kwota;Status;Rodzaj;Data dodania;Kontakt
    const dataLines = lines.slice(1);

    const transactions = dataLines
      .map((line) => {
        const parts = line.split(';');
        const [tytul, kwota, status, rodzaj, data_dodania] = parts.map((p) =>
          (p || '').trim()
        );
        return { tytul, kwota, status, rodzaj, data_dodania };
      })
      .filter((t) => t.tytul && t.kwota); // minimalne wymagania

    if (!transactions.length) {
      alert('Nie udało się odczytać żadnych transakcji z pliku CSV.');
      return;
    }

    const { data } = await api.post('/api/transakcje/import', {
      transactions,
    });

    // odświeżamy listę
    const refreshed = await api.get('/api/transakcje');
    setTransakcje(refreshed.data || []);

    alert(`Zaimportowano ${data.imported || transactions.length} transakcji.`);
  } catch (e) {
    console.error('Błąd importu CSV transakcji:', e);
    if (e.response?.status === 403) {
      alert('Tylko administrator może importować transakcje.');
    } else {
      alert('Nie udało się zaimportować transakcji z pliku CSV.');
    }
  } finally {
    event.target.value = '';
  }
};


const incomeSum = transakcje
  .filter((t) => t.rodzaj === 'zarobek')
  .reduce((sum, t) => sum + Number(t.kwota || 0), 0);

const expenseSum = transakcje
  .filter((t) => t.rodzaj === 'wydatek')
  .reduce((sum, t) => sum + Number(t.kwota || 0), 0);

const balance = incomeSum - expenseSum;

  const znajdzKontakt = (id) =>
    kontakty.find((k) => String(k.id) === String(id));

  return (
  <Box
    sx={{
      background: 'linear-gradient(180deg, #f0f4ff 0%, #f5f5f5 40%)',
      minHeight: '100vh',
      py: 3,
    }}
  >
    <Container maxWidth="lg">
      {/* Nagłówek + przyciski */}
      <Box
        mb={2}
        mt={1}
        display="flex"
        justifyContent="space-between"
        alignItems="center"
      >
        <Typography variant="h4">Transakcje</Typography>

        <Box display="flex" gap={1}>
          <Button
            variant="outlined"
            onClick={() => setPokazFiltry((prev) => !prev)}
            startIcon={pokazFiltry ? <FilterAltOffIcon /> : <FilterAltIcon />}
          >
            {pokazFiltry ? 'Ukryj filtry' : 'Pokaż filtry'}
          </Button>

          <Button
            variant="outlined"
            size="small"
            onClick={handleExportTransakcje}
          >
            Eksportuj do CSV
          </Button>

          {isAdmin && (
            <>
              <input
                type="file"
                accept=".csv"
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={handleImportTransakcje}
              />
              <Button
                variant="outlined"
                size="small"
                onClick={() => fileInputRef.current?.click()}
              >
                Importuj CSV
              </Button>
            </>
          )}
        </Box>
      </Box>

      {/* Karty z sumami bieżącej listy */}
      <Box
  mb={3}
  display="grid"
  gridTemplateColumns={{ xs: '1fr', md: 'repeat(3, 1fr)' }}
  gap={2}
>
  {/* Suma zarobków */}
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
      <MonetizationOnIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Suma zarobków (bieżąca lista)
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {incomeSum.toFixed(2)} zł
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Łączna wartość przychodów
      </Typography>
    </Box>
  </Paper>

  {/* Suma wydatków */}
  <Paper
    sx={{
      p: 2.5,
      borderRadius: 3,
      boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
      display: 'flex',
      alignItems: 'center',
      gap: 2,
      background: 'linear-gradient(135deg, #fee2e2 0%, #ffffff 60%)',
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
        bgcolor: '#fecaca',
        color: '#b91c1c',
      }}
    >
      <MoneyOffCsredIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Suma wydatków (bieżąca lista)
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {expenseSum.toFixed(2)} zł
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Łączna wartość kosztów
      </Typography>
    </Box>
  </Paper>

  {/* Bilans */}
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
        color: balance >= 0 ? '#15803d' : '#b91c1c',
      }}
    >
      <TrendingUpIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Bilans (zarobki − wydatki)
      </Typography>
      <Typography
        sx={{
          fontSize: 26,
          fontWeight: 700,
          color: balance >= 0 ? '#15803d' : '#b91c1c',
        }}
      >
        {balance.toFixed(2)} zł
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Dodatni bilans oznacza zysk
      </Typography>
    </Box>
  </Paper>
</Box>

      {errMsg && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {errMsg}
        </Alert>
      )}

      {/* Filtry */}
      <Collapse in={pokazFiltry}>
        <Box
          component={Paper}
          sx={{ p: 2, mb: 3 }}
          elevation={0}
          variant="outlined"
        >
          <Box display="flex" flexWrap="wrap" gap={2}>
            <TextField
              label="Od (data)"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={filtr.od}
              onChange={(e) =>
                setFiltr((f) => ({ ...f, od: e.target.value }))
              }
            />
            <TextField
              label="Do (data)"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={filtr.do}
              onChange={(e) =>
                setFiltr((f) => ({ ...f, do: e.target.value }))
              }
            />

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={filtr.status}
                onChange={(e) =>
                  setFiltr((f) => ({ ...f, status: e.target.value }))
                }
              >
                <MenuItem value="wszystkie">Wszystkie</MenuItem>
                <MenuItem value="oczekująca">Oczekujące</MenuItem>
                <MenuItem value="zrealizowana">Zrealizowane</MenuItem>
                <MenuItem value="anulowana">Anulowane</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Rodzaj</InputLabel>
              <Select
                label="Rodzaj"
                value={filtr.rodzaj}
                onChange={(e) =>
                  setFiltr((f) => ({ ...f, rodzaj: e.target.value }))
                }
              >
                <MenuItem value="wszystkie">Wszystkie</MenuItem>
                <MenuItem value="zarobek">Zarobek</MenuItem>
                <MenuItem value="wydatek">Wydatek</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 200 }}>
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
                  <MenuItem key={k.id} value={String(k.id)}>
                    {k.imie_nazwisko}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button onClick={() => setFiltr({
              od: '',
              do: '',
              status: 'wszystkie',
              rodzaj: 'wszystkie',
              kontakt_id: 'wszyscy',
            })}>
              Wyczyść
            </Button>
          </Box>
        </Box>
      </Collapse>

      {/* Formularz dodawania / edycji */}
      <Box
        component={Paper}
        sx={{ p: 2, mb: 3 }}
        elevation={0}
        variant="outlined"
      >
        <Typography variant="h6" sx={{ mb: 2 }}>
          {trybEdycji ? 'Edytuj transakcję' : 'Dodaj transakcję'}
        </Typography>

        <Box display="flex" flexWrap="wrap" gap={2}>
          <TextField
            label="Tytuł"
            value={formularz.opis}
            onChange={(e) =>
              setFormularz((f) => ({ ...f, opis: e.target.value }))
            }
            sx={{ minWidth: 260 }}
          />
          <TextField
            label="Kwota"
            type="number"
            value={formularz.kwota}
            onChange={(e) =>
              setFormularz((f) => ({ ...f, kwota: e.target.value }))
            }
            sx={{ minWidth: 140 }}
          />

          <FormControl sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={formularz.status}
              onChange={(e) =>
                setFormularz((f) => ({ ...f, status: e.target.value }))
              }
            >
              <MenuItem value="oczekująca">Oczekująca</MenuItem>
              <MenuItem value="zrealizowana">Zrealizowana</MenuItem>
              <MenuItem value="anulowana">Anulowana</MenuItem>
            </Select>
          </FormControl>

          <FormControl sx={{ minWidth: 160 }}>
            <InputLabel>Rodzaj</InputLabel>
            <Select
              label="Rodzaj"
              value={formularz.rodzaj}
              onChange={(e) =>
                setFormularz((f) => ({ ...f, rodzaj: e.target.value }))
              }
            >
              <MenuItem value="zarobek">Zarobek</MenuItem>
              <MenuItem value="wydatek">Wydatek</MenuItem>
            </Select>
          </FormControl>

          <FormControl sx={{ minWidth: 220 }}>
            <InputLabel>Kontakt</InputLabel>
            <Select
              label="Kontakt"
              value={formularz.kontakt_id}
              onChange={(e) =>
                setFormularz((f) => ({
                  ...f,
                  kontakt_id: e.target.value,
                }))
              }
            >
              <MenuItem value="">Brak</MenuItem>
              {kontakty.map((k) => (
                <MenuItem key={k.id} value={String(k.id)}>
                  {k.imie_nazwisko}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            label="Data dodania"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={formularz.data_dodania}
            onChange={(e) =>
              setFormularz((f) => ({ ...f, data_dodania: e.target.value }))
            }
          />

          <Box display="flex" alignItems="center" gap={1}>
            <Button variant="contained" onClick={zapiszTransakcje}>
              {trybEdycji ? 'Zapisz zmiany' : 'Dodaj'}
            </Button>
            {trybEdycji && (
              <Button onClick={resetujFormularz}>Anuluj edycję</Button>
            )}
          </Box>
        </Box>
      </Box>

      {/* Tabela */}
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Tytuł</TableCell>
            <TableCell>Kwota</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Rodzaj</TableCell>
            <TableCell>Data dodania</TableCell>
            <TableCell>Kontakt</TableCell>
            <TableCell>Pliki</TableCell>
            <TableCell>Akcje</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {widok.map((t) => {
            const kontakt = znajdzKontakt(t.kontakt_id);
            const listaPlikow = pliki[t.id] || [];
            return (
              <TableRow key={t.id}>
                <TableCell>{t.tytul || t.opis}</TableCell>
                <TableCell>{formatPLN(t.kwota)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={t.status}
                    color={statusChipColor(t.status)}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  {t.rodzaj === 'zarobek' ? (
                    <Chip size="small" label="zarobek" color="success" />
                  ) : (
                    <Chip size="small" label="wydatek" color="error" />
                  )}
                </TableCell>
                <TableCell>{(t.data_dodania || '').slice(0, 10)}</TableCell>
                <TableCell>{kontakt?.imie_nazwisko || '—'}</TableCell>

                {/* KOLUMNA PLIKÓW */}
                <TableCell>
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
    {/* Іконки: dodaj plik + odśwież */}
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Tooltip
        title={uploadingId === t.id ? 'Wysyłanie pliku…' : 'Dodaj plik'}
      >
        <span>
          <IconButton
            component="label"
            size="small"
            color="primary"
            disabled={uploadingId === t.id}
          >
            <UploadFileIcon fontSize="small" />
            <input
              type="file"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  uploadPlik(t.id, file);
                  e.target.value = '';
                }
              }}
            />
          </IconButton>
        </span>
      </Tooltip>

      <Tooltip title="Odśwież listę plików">
        <IconButton
          size="small"
          color="primary"
          onClick={() => zaladujPliki(t.id)}
        >
          <RefreshIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>

    {/* Список файлів з хрестиком */}
    {listaPlikow.length > 0 && (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          maxWidth: 260,
        }}
      >
        {listaPlikow.map((p) => (
          <Box
            key={p.id}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#f5f5f5',
              borderRadius: '6px',
              padding: '4px 8px',
            }}
          >
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              style={{
                textDecoration: 'none',
                color: '#1976d2',
                fontSize: '0.85rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '200px',
              }}
            >
              {p.original_name}
            </a>

            {isAdmin && (
  <CloseIcon
    onClick={() => deletePlik(p.id, t.id)}
    sx={{
      fontSize: '18px',
      color: '#d32f2f',
      cursor: 'pointer',
      '&:hover': { color: '#b71c1c' },
    }}
  />
  )}
          </Box>
        ))}
      </Box>
    )}
  </Box>
</TableCell>

                <TableCell>
                  <Button
                    size="small"
                    onClick={() => ustawEdycje(t)}
                    sx={{ mr: 1 }}
                  >
                    Edytuj
                  </Button>
                  {isAdmin && (
                  <Button
                    size="small"
                    color="error"
                    onClick={() => usunTransakcje(t.id)}
                  >
                    Usuń
                  </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
          {widok.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} align="center" sx={{ opacity: 0.7 }}>
                Brak transakcji dla wybranych filtrów.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Container>
    </Box>
  );
}

export default TransactionsPage;
