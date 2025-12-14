// src/pages/ContactsPage.js
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useTheme } from '@mui/material/styles';
import {
  Container,
  Typography,
  Paper,
  Box,
  TextField,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Alert,
  Collapse,
  Avatar
} from '@mui/material';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import DownloadIcon from '@mui/icons-material/Download';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';

import PersonOffIcon from '@mui/icons-material/PersonOff';
import ApartmentIcon from '@mui/icons-material/Apartment';
import api from '../api';
import { getCurrentUser } from '../utils/auth';

const ContactsPage = () => {
  const [kontakty, setKontakty] = useState([]);
  const [errMsg, setErrMsg] = useState('');
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // FORM
  const [form, setForm] = useState({
    imie_nazwisko: '',
    email: '',
    telefon: '',
    firma: '',
  });
  const [trybEdycji, setTrybEdycji] = useState(false);
  const [edytowaneId, setEdytowaneId] = useState(null);

  // FILTR
  const [filtr, setFiltr] = useState({ q: '' });
  const [pokazFiltry, setPokazFiltry] = useState(false);

  // SUGESTIE FIRM
  const [firmySugestie, setFirmySugestie] = useState([]);
  const [loadingFirmy, setLoadingFirmy] = useState(false);

  // ROLE
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === 'admin';
//Import csv
  const fileInputRef = useRef(null);

  // === ŁADOWANIE KONTAKTÓW ===
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get('/api/kontakty');
        setKontakty(data || []);
      } catch (e) {
        console.error('Błąd ładowania kontaktów:', e);
        setErrMsg('Nie udało się załadować kontaktów.');
      }
    };
    load();
  }, []);

  // Statystyki do kart na górze
  const stats = useMemo(() => {
    const total = kontakty.length;
    const withCompany = (kontakty || []).filter(
      (k) => k.firma && k.firma !== '—'
    ).length;
    const withoutCompany = total - withCompany;
    return { total, withCompany, withoutCompany };
  }, [kontakty]);

  // Widok po filtrze
  const view = useMemo(() => {
    const q = (filtr.q || '').toLowerCase();
    if (!q) return kontakty;
    return (kontakty || []).filter((k) => {
      const s =
        (k.imie_nazwisko || '') +
        ' ' +
        (k.email || '') +
        ' ' +
        (k.telefon || '') +
        ' ' +
        (k.firma || '');
      return s.toLowerCase().includes(q);
    });
  }, [kontakty, filtr]);

  const resetForm = () => {
    setForm({
      imie_nazwisko: '',
      email: '',
      telefon: '',
      firma: '',
    });
    setTrybEdycji(false);
    setEdytowaneId(null);
    setErrMsg('');
    setFirmySugestie([]);
  };

  const handleSubmit = async () => {
    setErrMsg('');
    const payload = {
      imie_nazwisko: (form.imie_nazwisko || '').trim(),
      email: (form.email || '').trim(),
      telefon: (form.telefon || '').trim() || null,
      firma: (form.firma || '').trim() || null,
    };

    if (!payload.imie_nazwisko || !payload.email) {
      setErrMsg('Uzupełnij co najmniej: Imię i nazwisko oraz E-mail.');
      return;
    }

    try {
      if (trybEdycji) {
        await api.put(`/api/kontakty/${edytowaneId}`, payload);
        setKontakty((list) =>
          list.map((k) => (k.id === edytowaneId ? { ...k, ...payload } : k))
        );
      } else {
        const { data } = await api.post('/api/kontakty', payload);
        setKontakty((list) => [data, ...list]);
      }
      resetForm();
    } catch (e) {
      console.error('Błąd zapisu kontaktu:', e);
      setErrMsg('Nie udało się zapisać kontaktu.');
    }
  };

  const handleEdit = (k) => {
    setTrybEdycji(true);
    setEdytowaneId(k.id);
    setForm({
      imie_nazwisko: k.imie_nazwisko || '',
      email: k.email || '',
      telefon: k.telefon || '',
      firma: k.firma || '',
    });
    setFirmySugestie([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Usunąć kontakt?')) return;
    try {
      await api.delete(`/api/kontakty/${id}`);
      setKontakty((list) => list.filter((k) => k.id !== id));
    } catch (e) {
      console.error('Błąd usuwania kontaktu:', e);
      if (e.response?.status === 403) {
        setErrMsg('Tylko administrator może usuwać kontakty.');
      } else {
        setErrMsg('Nie udało się usunąć kontaktu.');
      }
    }
  };

  // === AUTOCOMPLETE FIRM ===
  const searchFirmy = async (value) => {
    const q = value.trim();
    if (q.length < 2) {
      setFirmySugestie([]);
      return;
    }
    try {
      setLoadingFirmy(true);
      const { data } = await api.get('/api/firmy/search', {
        params: { q },
      });
      setFirmySugestie(data || []);
    } catch (e) {
      console.error('Błąd wyszukiwania firm:', e);
    } finally {
      setLoadingFirmy(false);
    }
  };

  // === EKSPORT CSV ===
  const handleExportKontakty = () => {
    const base = api.defaults.baseURL || 'http://localhost:5000';
    const url = `${base.replace(/\/$/, '')}/api/kontakty/export/csv`;
    window.open(url, '_blank');
  };

  const handleImportKontakty = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    setErrMsg('');

    // читаємо файл як текст
    const text = await file.text();

    // розбиваємо на рядки, прибираємо порожні
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      setErrMsg('Plik CSV jest pusty lub zawiera tylko nagłówek.');
      return;
    }

    // перший рядок – заголовок
    const dataLines = lines.slice(1);

    // у твоєму eksporcie: Imię i nazwisko;E-mail;Telefon;Firma;Data dodania
    const contacts = dataLines
      .map((line) => {
        const parts = line.split(';');
        const [imie_nazwisko, email, telefon, firma] = parts.map((p) =>
          (p || '').trim()
        );
        return { imie_nazwisko, email, telefon, firma };
      })
      // вимагаємо хоча б ім'я+прізвище та email
      .filter((c) => c.imie_nazwisko && c.email);

    if (!contacts.length) {
      setErrMsg('Nie udało się odczytać żadnych kontaktów z pliku CSV.');
      return;
    }

    // відправляємо на backend
    const { data } = await api.post('/api/kontakty/import', { contacts });

    // перезавантажуємо список контактів, щоб мати правильні ID
    const refreshed = await api.get('/api/kontakty');
    setKontakty(refreshed.data || []);

    alert(`Zaimportowano ${data.imported || contacts.length} kontaktów.`);
  } catch (e) {
    console.error('Błąd importu CSV:', e);
    if (e.response?.status === 403) {
      setErrMsg('Tylko administrator może importować kontakty.');
    } else {
      setErrMsg('Nie udało się zaimportować kontaktów z pliku CSV.');
    }
  } finally {
    // очищаємо value, щоб можна було вибрати той самий файл ще раз
    event.target.value = '';
  }
};

const totalContacts = kontakty.length;
const withCompany = kontakty.filter((k) => k.firma && k.firma !== '—').length;
const withoutCompany = totalContacts - withCompany;


  return (
    <Box
      sx={{
        minHeight: '100vh',
        py: 3,
        // інший фон залежно від теми
        background: isDark
          ? 'radial-gradient(circle at top, #1f2937 0%, #020617 55%, #000000 100%)'
          : 'linear-gradient(180deg, #f0f4ff 0%, #f5f5f5 40%)',
      }}
    >
      <Container maxWidth="lg">
        {/* nagłówek + przyciski */}
        <Box
          mb={2}
          display="flex"
          justifyContent="space-between"
          alignItems="center"
        >
          <Box>
  <Typography variant="h4" component="h1">
    Kontakty
  </Typography>
  <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
    Zarządzaj bazą klientów i powiązanymi firmami.
  </Typography>
  </Box>
          <Box display="flex" gap={1}>
  <Button
    variant="outlined"
    startIcon={<FilterAltIcon />}
    onClick={() => setPokazFiltry((prev) => !prev)}
  >
    {pokazFiltry ? 'Ukryj filtry' : 'Pokaż filtry'}
  </Button>

  <Button
    variant="outlined"
    startIcon={<DownloadIcon />}
    onClick={handleExportKontakty}
  >
    Eksportuj do CSV
  </Button>

  {isAdmin && (
    <>
      {/* прихований input для файлу */}
      <input
        type="file"
        accept=".csv"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={handleImportKontakty}
      />
      <Button
        variant="outlined"
        onClick={() => fileInputRef.current?.click()}
      >
        Importuj CSV
      </Button>
    </>
  )}
</Box>
</Box>

        {/* karty jak w Transakcjach */}
        <Box
  mb={3}
  display="grid"
  gridTemplateColumns={{ xs: '1fr', md: 'repeat(3, 1fr)' }}
  gap={2}
>
  {/* Łącznie kontaktów */}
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
      <PeopleAltIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Łącznie kontaktów
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {totalContacts}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Wszystkie zapisane osoby / firmy
      </Typography>
    </Box>
  </Paper>

  {/* Z przypisaną firmą */}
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
      <ApartmentIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Z przypisaną firmą
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {withCompany}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Kontakty powiązane z firmą
      </Typography>
    </Box>
  </Paper>

  {/* Bez firmy */}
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
      <PersonOffIcon />
    </Box>
    <Box>
      <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
        Bez firmy
      </Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700 }}>
        {withoutCompany}
      </Typography>
      <Typography sx={{ fontSize: 12, opacity: 0.6 }}>
        Kontakty bez przypisanej firmy
      </Typography>
    </Box>
  </Paper>
</Box>

        {errMsg && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {errMsg}
          </Alert>
        )}

        {/* FILTR SZUKANIA */}
        <Collapse in={pokazFiltry}>
          <Paper
            sx={{
              p: 2,
              mb: 2,
              borderRadius: 3,
              boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
            }}
          >
            <Box display="flex" gap={2} flexWrap="wrap">
              <TextField
                label="Szukaj (imię, e-mail, firma)"
                sx={{ minWidth: 280 }}
                value={filtr.q}
                onChange={(e) =>
                  setFiltr((f) => ({ ...f, q: e.target.value }))
                }
              />
              <Button onClick={() => setFiltr({ q: '' })}>Wyczyść</Button>
            </Box>
          </Paper>
        </Collapse>

        {/* FORMULARZ */}
    <Paper
  sx={{
    p: 2,
    mb: 3,
    borderRadius: 3,
    boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
  }}
>
  <Typography variant="h6" sx={{ mb: 2 }}>
    {trybEdycji ? 'Edytuj kontakt' : 'Dodaj nowy kontakt'}
  </Typography>

  {/* один контейнер-колонка */}
  <Box display="flex" flexDirection="column" gap={2}>
    {/* рядок з полями */}
    <Box display="flex" gap={2} flexWrap="wrap">
      <TextField
        label="Imię i nazwisko"
        value={form.imie_nazwisko}
        onChange={(e) =>
          setForm((f) => ({ ...f, imie_nazwisko: e.target.value }))
        }
        sx={{ minWidth: 260 }}
      />
      <TextField
        label="E-mail"
        type="email"
        value={form.email}
        onChange={(e) =>
          setForm((f) => ({ ...f, email: e.target.value }))
        }
        sx={{ minWidth: 260 }}
      />
      <TextField
        label="Telefon"
        value={form.telefon}
        onChange={(e) =>
          setForm((f) => ({ ...f, telefon: e.target.value }))
        }
        sx={{ minWidth: 200 }}
      />

      {/* Firma + sugestie — залишаємо як було */}
      <Box sx={{ position: 'relative', minWidth: 260 }}>
        <TextField
          fullWidth
          label="Firma (z API)"
          value={form.firma}
          onChange={(e) => {
            const val = e.target.value;
            setForm((f) => ({ ...f, firma: val }));
            searchFirmy(val);
          }}
          helperText={
            loadingFirmy
              ? 'Ładowanie propozycji...'
              : 'Zacznij wpisywać nazwę (min. 2 znaki)'
          }
        />

        {firmySugestie.length > 0 && (
          <Paper
            sx={{
              position: 'absolute',
              zIndex: 20,
              left: 0,
              right: 0,
              mt: 0.5,
              maxHeight: 260,
              overflowY: 'auto',
              borderRadius: 2,
            }}
          >
            {firmySugestie.map((f) => (
              <Box
                key={f.id || f.nip || f.nazwa}
                sx={{
                  p: 1,
                  cursor: 'pointer',
                  '&:hover': { backgroundColor: '#f5f5f5' },
                }}
                onClick={() => {
                  setForm((prev) => ({ ...prev, firma: f.nazwa }));
                  setFirmySugestie([]);
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {f.nazwa}
                </Typography>
                {(f.nip || f.adres) && (
                  <Typography
                    variant="caption"
                    sx={{ display: 'block', opacity: 0.7 }}
                  >
                    {f.nip && `NIP: ${f.nip} `}
                    {f.adres && `• ${f.adres}`}
                  </Typography>
                )}
              </Box>
            ))}
          </Paper>
        )}
      </Box>
    </Box>

    {/* кнопки під полями, але справа */}
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        alignSelf: 'flex-end', // притискає весь блок до правого краю
      }}
    >
      <Button variant="contained" onClick={handleSubmit}>
        {trybEdycji ? 'Zapisz zmiany' : 'Dodaj kontakt'}
      </Button>
      {trybEdycji && (
        <Button onClick={resetForm}>Anuluj edycję</Button>
      )}
    </Box>
  </Box>
</Paper>
                {/* TABELA */}
        <Table sx={{ mt: 1 }}>
          <TableHead>
            <TableRow>
              <TableCell>Imię i nazwisko</TableCell>
              <TableCell>E-mail</TableCell>
              <TableCell>Telefon</TableCell>
              <TableCell>Firma</TableCell>
              <TableCell>Dodano</TableCell>
              <TableCell>Akcje</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {view.map((k) => (
              <TableRow key={k.id}>
                <TableCell>
  <Box display="flex" alignItems="center" gap={1.5}>
    <Avatar
      sx={{
        width: 32,
        height: 32,
        bgcolor: '#1976d2',
        fontSize: 14,
      }}
    >
      {(k.imie_nazwisko || '?')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('')}
    </Avatar>
    <Typography>{k.imie_nazwisko}</Typography>
  </Box>
</TableCell>
                <TableCell>{k.email}</TableCell>
                <TableCell>{k.telefon || '—'}</TableCell>
                <TableCell>{k.firma || '—'}</TableCell>
                <TableCell>{(k.created_at || '').slice(0, 10)}</TableCell>
                <TableCell>
                  <Button size="small" onClick={() => handleEdit(k)}>
                    Edytuj
                  </Button>
                  {isAdmin && (
                    <Button
                      size="small"
                      color="error"
                      onClick={() => handleDelete(k.id)}
                    >
                      Usuń
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}

            {view.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  style={{ textAlign: 'center', opacity: 0.6 }}
                >
                  Brak kontaktów dla wybranego filtra
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Container>
    </Box>
  );
};

export default ContactsPage;
