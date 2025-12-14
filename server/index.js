// server/index.js
'use strict';
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
require('dotenv').config();
const firmyRouter = require('./routes/firmy');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

// ---------- MySQL (mysql2 callback API; без промісів) ----------
const mysql = require('mysql2');
const db = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT,
  user:     process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  connectionLimit: 10,
  dateStrings: true,   // дати повертаємо як string (зручно для фронту)
});

db.getConnection((err, conn) => {
  if (err) {
    console.error('❌ Błąd połączenia z bazą:', err.code || err.message);
  } else {
    console.log('✅ Połączono z bazą danych MySQL (pool)');
    conn.release();
  }
});

// зручний хелпер
function q(sql, params, cb) { db.query(sql, params, cb); }

// ---------- AUTH MIDDLEWARE (rola z req.session.user) ----------
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'NOT_AUTHENTICATED' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'NOT_AUTHENTICATED' });
  }
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'FORBIDDEN_ADMIN_ONLY' });
  }
  next();
}

// одноразовий seed ролі admin (за EMAIL з .env)
if (process.env.ADMIN_EMAIL) {
  q(
    'UPDATE users SET role="admin" WHERE email=?',
    [process.env.ADMIN_EMAIL],
    (e, r) => {
      if (e) {
        console.error('Seed admin error:', e.code || e.message);
      } else if (r.affectedRows) {
        console.log(`👑 Admin role ensured for ${process.env.ADMIN_EMAIL}`);
      } else {
        console.log('👑 Admin role: nothing to update');
      }
    }
  );
}

const app = express();

// ---------- Upload plików ----------
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  },
});

// dozwolone typy
const allowedMime = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (allowedMime.has(file.mimetype)) cb(null, true);
    else cb(new Error('INVALID_FILE_TYPE'));
  },
});

// статична папка для pobierania plików
app.use('/uploads', express.static(uploadDir));

// ---------- Middlewares ----------
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());

const store = new MySQLStore({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT,
  user:     process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  createDatabaseTable: true,
});

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  store,
  cookie: { httpOnly: true, sameSite: 'lax' },
}));

app.use('/api/firmy', firmyRouter);

// ---------- Health ----------
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// ===================================================================
//                              KONTAKTY
// ===================================================================
app.get('/api/kontakty', requireAuth, (_req, res) => {
  const sql = `
    SELECT id, imie_nazwisko, email, telefon, firma, created_at
      FROM kontakty
     ORDER BY id DESC
  `;
  q(sql, [], (err, rows) =>
    err ? res.status(500).json({ error: 'SQL_ERROR' }) : res.json(rows)
  );
});

app.post('/api/kontakty', requireAuth, (req, res) => {
  const { imie_nazwisko, email, telefon, firma } = req.body || {};
  if (!imie_nazwisko || !email) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  q(
    `INSERT INTO kontakty (imie_nazwisko, email, telefon, firma) VALUES (?,?,?,?)`,
    [imie_nazwisko, email, telefon || null, firma || null],
    (err, r) => {
      if (err) return res.status(500).json({ error: 'SQL_ERROR' });
      q(
        `SELECT id, imie_nazwisko, email, telefon, firma, created_at FROM kontakty WHERE id=?`,
        [r.insertId],
        (_e2, rows) =>
          res.status(201).json(
            rows?.[0] ?? {
              id: r.insertId,
              imie_nazwisko,
              email,
              telefon: telefon || null,
              firma: firma || null,
            }
          )
      );
    }
  );
});

app.put('/api/kontakty/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { imie_nazwisko, email, telefon, firma } = req.body || {};
  if (!imie_nazwisko || !email) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  q(
    `UPDATE kontakty SET imie_nazwisko=?, email=?, telefon=?, firma=? WHERE id=?`,
    [imie_nazwisko, email, telefon || null, firma || null, id],
    (err) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({ ok: true })
  );
});

app.delete('/api/kontakty/:id', requireAdmin, (req, res) => {
  q(
    `DELETE FROM kontakty WHERE id=?`,
    [req.params.id],
    (err) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({ ok: true })
  );
});

// ===================================================================
//                      EKSPORT KONTAKTÓW (CSV)
// GET /api/kontakty/export/csv
// ===================================================================
app.get('/api/kontakty/export/csv', (_req, res) => {
  const sql = `
    SELECT id, imie_nazwisko, email, telefon, firma, created_at
      FROM kontakty
     ORDER BY id DESC
  `;

  q(sql, [], (err, rows) => {
    if (err) {
      console.error('CSV kontakty SQL error:', err);
      return res.status(500).json({ error: 'SQL_ERROR' });
    }

    const csvEscape = (v) => {
      const s = v == null ? '' : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const header = [
      'ID',
      'Imię i nazwisko',
      'E-mail',
      'Telefon',
      'Firma',
      'Data utworzenia',
    ];

    const lines = (rows || []).map((r) =>
      [
        r.id,
        r.imie_nazwisko,
        r.email,
        r.telefon,
        r.firma,
        r.created_at,
      ].map(csvEscape).join(';')
    );

    const csv = '\uFEFF' + header.map(csvEscape).join(';') + '\n' + lines.join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="kontakty.csv"');
    res.send(csv);
  });
});

// IMPORT KONTAKTÓW Z CSV (JSON z frontu)
app.post('/api/kontakty/import', (req, res) => {
  // Tylko admin może importować
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }

  const contacts = req.body.contacts;
  if (!Array.isArray(contacts) || contacts.length === 0) {
    return res.status(400).json({ error: 'NO_CONTACTS' });
  }

  // Przygotowanie danych do INSERT
  const values = contacts
    .map((c) => [
      (c.imie_nazwisko || '').trim(),
      (c.email || '').trim(),
      (c.telefon || null),
      (c.firma || null),
    ])
    // wymagamy imienia+nazwiska i e-maila
    .filter((row) => row[0] && row[1]);

  if (!values.length) {
    return res.status(400).json({ error: 'EMPTY_AFTER_FILTER' });
  }

  const sql =
    'INSERT INTO kontakty (imie_nazwisko, email, telefon, firma) VALUES ?';

  db.query(sql, [values], (err, result) => {
    if (err) {
      console.error('Błąd importu kontaktów:', err);
      return res.status(500).json({ error: 'IMPORT_FAILED' });
    }
    res.json({ imported: values.length });
  });
});

// ===================================================================
//                               ZADANIA  (opis ⇄ tytul)
// ===================================================================
app.get('/api/zadania', requireAuth, (_req, res) => {
  const sql = `
    SELECT z.id,
           z.opis AS tytul,               -- alias для фронта
           z.status,
           z.data_wykonania,
           z.kontakt_id,
           z.created_at,
           k.imie_nazwisko
      FROM zadania z
      LEFT JOIN kontakty k ON k.id = z.kontakt_id
     ORDER BY z.data_wykonania ASC
  `;
  q(sql, [], (err, rows) =>
    err ? res.status(500).json({ error: 'SQL_ERROR' }) : res.json(rows)
  );
});

app.post('/api/zadania', requireAuth, (req, res) => {
  const tytul = (req.body?.tytul ?? req.body?.opis ?? '').trim();
  const status = req.body?.status || 'oczekujące';
  const data_wykonania = req.body?.data_wykonania;
  const kontakt_id = req.body?.kontakt_id || null;

  if (!tytul || !data_wykonania) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  q(
    `INSERT INTO zadania (opis, status, data_wykonania, kontakt_id) VALUES (?,?,?,?)`,
    [tytul, status, data_wykonania, kontakt_id],
    (err, r) => {
      if (err) return res.status(500).json({ error: 'SQL_ERROR' });
      res.status(201).json({
        id: r.insertId,
        tytul,
        status,
        data_wykonania,
        kontakt_id,
      });
    }
  );
});

app.put('/api/zadania/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const tytul = (req.body?.tytul ?? req.body?.opis ?? '').trim();
  const status = req.body?.status || 'oczekujące';
  const data_wykonania = req.body?.data_wykonania;
  const kontakt_id = req.body?.kontakt_id || null;

  if (!tytul || !data_wykonania) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  q(
    `UPDATE zadania SET opis=?, status=?, data_wykonania=?, kontakt_id=? WHERE id=?`,
    [tytul, status, data_wykonania, kontakt_id, id],
    (err) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({ ok: true })
  );
});

app.delete('/api/zadania/:id', requireAdmin, (req, res) => {
  q(
    `DELETE FROM zadania WHERE id=?`,
    [req.params.id],
    (err) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({ ok: true })
  );
});

// ===================================================================
//                         TRANSAKCJE  (opis ⇄ tytul + дата)
// ===================================================================
// ===================================================================
//                         TRANSAKCJE  (opis ⇄ tytul + дата)
// ===================================================================

app.get('/api/transakcje', requireAuth, (_req, res) => {
  const sql = `
    SELECT t.id,
           t.opis AS tytul,
           t.kwota,
           t.status,
           t.rodzaj,
           t.typ,
           t.dokument_url,
           t.kontakt_id,
           t.data_dodania,
           t.created_at,
           k.imie_nazwisko
      FROM transakcje t
      LEFT JOIN kontakty k ON k.id = t.kontakt_id
     ORDER BY t.id DESC
  `;
  q(sql, [], (err, rows) =>
    err ? res.status(500).json({ error: 'SQL_ERROR' }) : res.json(rows)
  );
});

app.post('/api/transakcje', requireAuth, (req, res) => {
  const tytul = (req.body?.tytul ?? req.body?.opis ?? '').trim();
  if (!tytul || req.body.kwota == null || !req.body.status) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  const rodzaj       = req.body.rodzaj === 'wydatek' ? 'wydatek' : 'zarobek';
  const kwota        = Math.abs(Number(req.body.kwota));
  const typ          = req.body.typ || 'zakup';
  const kontakt_id   = req.body.kontakt_id || null;
  const dokument_url = req.body.dokument_url || null;
  const dateVal      = req.body.data_dodania
    ? String(req.body.data_dodania).slice(0, 10)
    : null; // якщо не передано – дамо CURRENT_DATE в SQL

  const sql = `
    INSERT INTO transakcje
      (opis, kwota, status, rodzaj, typ, dokument_url, kontakt_id, data_dodania)
    VALUES (?,?,?,?,?,?,?, COALESCE(?, CURRENT_DATE))
  `;

  q(
    sql,
    [tytul, kwota, req.body.status, rodzaj, typ, dokument_url, kontakt_id, dateVal],
    (err, r) => {
      if (err) {
        console.error('SQL error (INSERT transakcje):', err);
        return res.status(500).json({ error: 'SQL_ERROR' });
      }
      res.status(201).json({
        id: r.insertId,
        tytul,
        kwota,
        status: req.body.status,
        rodzaj,
        typ,
        dokument_url,
        kontakt_id,
        data_dodania: dateVal || new Date().toISOString().slice(0, 10),
      });
    }
  );
});

app.put('/api/transakcje/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const tytul = (req.body?.tytul ?? req.body?.opis ?? '').trim();
  if (!tytul || req.body.kwota == null || !req.body.status) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }

  const rodzaj       = req.body.rodzaj === 'wydatek' ? 'wydatek' : 'zarobek';
  const kwota        = Math.abs(Number(req.body.kwota));
  const typ          = req.body.typ || 'zakup';
  const kontakt_id   = req.body.kontakt_id || null;
  const dokument_url = req.body.dokument_url || null;
  const dateVal      = req.body.data_dodania
    ? String(req.body.data_dodania).slice(0, 10)
    : null;

  const sql = `
    UPDATE transakcje
       SET opis=?,
           kwota=?,
           status=?,
           rodzaj=?,
           typ=?,
           dokument_url=?,
           kontakt_id=?,
           data_dodania=COALESCE(?, data_dodania)
     WHERE id=?
  `;

  q(
    sql,
    [tytul, kwota, req.body.status, rodzaj, typ, dokument_url, kontakt_id, dateVal, id],
    (err) => {
      if (err) {
        console.error('SQL error (UPDATE transakcje):', err);
        return res.status(500).json({ error: 'SQL_ERROR' });
      }
      res.json({ ok: true });
    }
  );
});

app.delete('/api/transakcje/:id', requireAdmin, (req, res) => {
  q(
    `DELETE FROM transakcje WHERE id=?`,
    [req.params.id],
    (err) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({ ok: true })
  );
});



// фільтр за датами
app.get('/api/transakcje/filtr', requireAuth, (req, res) => {
  const { od, do: do_ } = req.query;
  if (!od || !do_) {
    return res.status(400).json({ error: 'WYMAGANE_OD_DO' });
  }

  const sql = `
    SELECT id,
           opis AS tytul,
           kwota,
           status,
           rodzaj,
           typ,
           dokument_url,
           kontakt_id,
           data_dodania,
           created_at
      FROM transakcje
     WHERE data_dodania BETWEEN ? AND ?
     ORDER BY data_dodania ASC
  `;

  q(sql, [od, do_], (err, rows) =>
    err ? res.status(500).json({ error: 'SQL_ERROR' }) : res.json(rows)
  );
});


// POST /api/transakcje/:id/plik  (pole "file")
app.post('/api/transakcje/:id/plik', requireAuth, upload.single('file'), (req, res) => {
  const transakcjaId = parseInt(req.params.id, 10);
  if (!transakcjaId || !req.file) {
    return res.status(400).json({ error: 'NO_FILE_OR_ID' });
  }

  const { filename, originalname, mimetype, size } = req.file;

  q(
    `INSERT INTO transakcje_pliki
       (transakcja_id, filename, original_name, mime_type, size)
     VALUES (?,?,?,?,?)`,
    [transakcjaId, filename, originalname, mimetype, size],
    (err, r) => {
      if (err) {
        console.error('SQL error (transakcje_pliki insert):', err);
        return res.status(500).json({ error: 'SQL_ERROR' });
      }

      res.json({
        id: r.insertId,
        transakcja_id: transakcjaId,
        filename,
        original_name: originalname,
        mime_type: mimetype,
        size,
        url: `/uploads/${filename}`,
      });
    }
  );
});

// GET /api/transakcje/:id/pliki  → lista plików danej transakcji
app.get('/api/transakcje/:id/pliki', requireAuth, (req, res) => {
  const transakcjaId = parseInt(req.params.id, 10);
  if (!transakcjaId) return res.json([]);

  q(
    `SELECT id, filename, original_name, mime_type, size, uploaded_at
       FROM transakcje_pliki
      WHERE transakcja_id=?
      ORDER BY uploaded_at DESC`,
    [transakcjaId],
    (err, rows) => {
      if (err) {
        console.error('SQL error (transakcje_pliki select):', err);
        return res.status(500).json({ error: 'SQL_ERROR' });
      }
      const mapped = rows.map((r) => ({
        ...r,
        url: `/uploads/${r.filename}`,
      }));
      res.json(mapped);
    }
  );
});

app.delete('/api/transakcje/pliki/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ error: 'BAD_ID' });

  // najpierw pobierz nazwę pliku
  q('SELECT filename FROM transakcje_pliki WHERE id=?', [id], (err, rows) => {
    if (err) {
      console.error('SQL error (select plik):', err);
      return res.status(500).json({ error: 'SQL_ERROR' });
    }
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND' });
    }

    const filename = rows[0].filename;

    // usuń rekord z bazy
    q('DELETE FROM transakcje_pliki WHERE id=?', [id], (err2) => {
      if (err2) {
        console.error('SQL error (delete plik):', err2);
        return res.status(500).json({ error: 'SQL_ERROR' });
      }

      // spróbuj usunąć fizyczний plik (без paniki jak się nie uda)
      const fullPath = path.join(uploadDir, filename);
      fs.unlink(fullPath, (fsErr) => {
        if (fsErr && fsErr.code !== 'ENOENT') {
          console.warn('Nie udało się usunąć pliku z dysку:', fsErr);
        }
      });

      return res.json({ ok: true });
    });
  });
});

// ===================================================================
//                         AGREGACJA для графіків
// ===================================================================
// GET /api/transakcje/agregacja?tryb=dzienne|miesieczne|roczne&typ=zarobki|wydatki&od=YYYY-MM-DD&do=YYYY-MM-DD&rok=YYYY
app.get('/api/transakcje/agregacja', requireAuth, (req, res) => {
  const tryb = String(req.query.tryb || 'miesieczne').toLowerCase();
  const typ  = String(req.query.typ  || 'zarobki').toLowerCase(); // zarobki|wydatki
  const od   = req.query.od || null;
  const do_  = req.query.do || null;
  const rok  = parseInt(req.query.rok || new Date().getFullYear(), 10);

  const rodzajWanted = typ === 'wydatki' ? 'wydatek' : 'zarobek';
  const signed = `SUM(CASE WHEN rodzaj='wydatek' THEN -kwota ELSE kwota END)`;

  if (tryb === 'dzienne') {
    if (!od || !do_) {
      return res
        .status(400)
        .json({ error: 'W trybie dziennym wymagane są parametry od i do' });
    }
    const sql = `
      SELECT DATE(data_dodania) AS label, ROUND(${signed},2) AS suma
        FROM transakcje
       WHERE rodzaj=? AND data_dodania BETWEEN ? AND ?
       GROUP BY DATE(data_dodania)
       ORDER BY DATE(data_dodania)
    `;
    return q(sql, [rodzajWanted, od, do_], (err, rows) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({
            granularity: 'dzienne',
            labels: rows.map((r) => String(r.label)),
            data: rows.map((r) => Number(r.suma) || 0),
          })
    );
  }

  if (tryb === 'miesieczne') {
    let where = `WHERE rodzaj=? AND YEAR(data_dodania)=?`;
    const params = [rodzajWanted, rok];
    if (od && do_) {
      where = `WHERE rodzaj=? AND data_dodania BETWEEN ? AND ?`;
      params.splice(1, 1, od, do_);
    }

    const sql = `
      SELECT DATE_FORMAT(data_dodania, '%Y-%m') AS label, ROUND(${signed},2) AS suma
        FROM transakcje
       ${where}
       GROUP BY DATE_FORMAT(data_dodania, '%Y-%m')
       ORDER BY label
    `;
    return q(sql, params, (err, rows) =>
      err
        ? res.status(500).json({ error: 'SQL_ERROR' })
        : res.json({
            granularity: 'miesieczne',
            labels: rows.map((r) => r.label),
            data: rows.map((r) => Number(r.suma) || 0),
          })
    );
  }

  // roczne
  const sql = `
    SELECT YEAR(data_dodania) AS label, ROUND(${signed},2) AS suma
      FROM transakcje
     WHERE rodzaj=?
     GROUP BY YEAR(data_dodania)
     ORDER BY YEAR(data_dodania)
  `;
  q(sql, [rodzajWanted], (err, rows) =>
    err
      ? res.status(500).json({ error: 'SQL_ERROR' })
      : res.json({
          granularity: 'roczne',
          labels: rows.map((r) => String(r.label)),
          data: rows.map((r) => Number(r.suma) || 0),
        })
  );
});

// ===================================================================
//                      EKSPORT TRANSAKCJI (CSV)
// GET /api/transakcje/export/csv
// ===================================================================
app.get('/api/transakcje/export/csv', (_req, res) => {
  const sql = `
    SELECT 
      t.id,
      t.opis      AS tytul,
      t.kwota,
      t.status,
      t.rodzaj,
      t.typ,
      t.data_dodania,
      k.imie_nazwisko AS kontakt
    FROM transakcje t
    LEFT JOIN kontakty k ON k.id = t.kontakt_id
    ORDER BY t.id DESC
  `;

  q(sql, [], (err, rows) => {
    if (err) {
      console.error('CSV transakcje SQL error:', err);
      return res.status(500).json({ error: 'SQL_ERROR' });
    }

    const csvEscape = (v) => {
      const s = v == null ? '' : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const header = [
      'ID',
      'Tytuł',
      'Kwota',
      'Status',
      'Rodzaj (zarobek/wydatek)',
      'Typ',
      'Data dodania',
      'Kontakt',
    ];

    const lines = (rows || []).map((r) =>
      [
        r.id,
        r.tytul,
        r.kwota,
        r.status,
        r.rodzaj,
        r.typ,
        r.data_dodania,
        r.kontakt,
      ].map(csvEscape).join(';')
    );

    const csv = '\uFEFF' + header.map(csvEscape).join(';') + '\n' + lines.join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transakcje.csv"');
    res.send(csv);
  });
});

const handleImportTransakcje = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    setError && setError('');

    const text = await file.text();

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      setError && setError('Plik CSV jest pusty lub zawiera tylko nagłówek.');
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
      setError &&
        setError('Nie udało się odczytać żadnych transakcji z pliku CSV.');
      return;
    }

    const { data } = await api.post('/api/transakcje/import', {
      transactions,
    });

    // odświeżamy listę z backendu
    const refreshed = await api.get('/api/transakcje');
    setTransakcje(refreshed.data || []);

    alert(`Zaimportowano ${data.imported || transactions.length} transakcji.`);
  } catch (e) {
    console.error('Błąd importu CSV transakcji:', e);
    if (e.response?.status === 403) {
      setError &&
        setError('Tylko administrator może importować transakcje.');
    } else {
      setError &&
        setError('Nie udało się zaimportować transakcji z pliku CSV.');
    }
  } finally {
    event.target.value = '';
  }
};


// ===================================================================
//                                 RAPORTY (картки)
// ===================================================================
app.get('/api/reports', requireAuth, (_req, res) => {
  q('SELECT SUM(kwota) AS suma FROM transakcje', [], (e1, r1) => {
    if (e1) return res.status(500).json({ error: 'SQL_ERROR' });
    q(
      'SELECT status, COUNT(*) AS liczba FROM transakcje GROUP BY status',
      [],
      (e2, r2) => {
        if (e2) return res.status(500).json({ error: 'SQL_ERROR' });
        q(
          'SELECT status, COUNT(*) AS liczba FROM zadania GROUP BY status',
          [],
          (e3, r3) => {
            if (e3) return res.status(500).json({ error: 'SQL_ERROR' });
            return res.json({
              sumaTransakcji: r1?.[0]?.suma ?? 0,
              transakcjeStatusy: r2 || [],
              zadaniaStatusy: r3 || [],
            });
          }
        );
      }
    );
  });
});

// ===================================================================
//                                 AUTH
// ===================================================================
app.post('/api/register', requireAdmin, async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'MISSING_EMAIL' });

  try {
    const plain = Math.random().toString(36).slice(-8);
    const hash = await bcrypt.hash(plain, 10);
    const role = 'user'; // усі нові користувачі як user (admin задаємо через ADMIN_EMAIL або ręcznie)

    q(
      `INSERT INTO users (email, password, role) VALUES (?,?,?)`,
      [email, hash, role],
      (err) => {
        if (err) return res.status(500).json({ error: 'SQL_ERROR' });

        const tr = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        });
        tr.sendMail(
          {
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Dostęp do systemu CRM',
            text: `Login: ${email}\nHasło: ${plain}`,
          },
          (mErr) =>
            mErr
              ? res.status(500).json({ error: 'MAIL_ERROR' })
              : res.json({ ok: true })
        );
      }
    );
  } catch (_e) {
    res.status(500).json({ error: 'INTERNAL' });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'MISSING_CREDENTIALS' });
  }

  q(
    `SELECT id, email, password, role FROM users WHERE email=? LIMIT 1`,
    [email],
    async (err, rows) => {
      if (err) return res.status(500).json({ error: 'SQL_ERROR' });
      const u = rows?.[0];
      if (!u) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

      let ok = false;
      try {
        ok = await bcrypt.compare(password, u.password);
      } catch {
        ok = false;
      }
      if (!ok) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

      req.session.userId = u.id;
      req.session.user = { id: u.id, email: u.email, role: u.role };
      res.json({ user: req.session.user });
    }
  );
});

app.get('/api/me', (req, res) => {
  if (req.session?.user) return res.json({ auth: true, user: req.session.user });
  res.json({ auth: false });
});

app.post('/api/logout', (req, res) => {
  req.session?.destroy(() => res.json({ ok: true }));
});

// ---------- global error guard ----------
app.use((err, _req, res, _next) => {
  if (err) {
    // limity/typ pliku
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'LIMIT_FILE_SIZE' });
    }
    if (err.message === 'INVALID_FILE_TYPE') {
      return res.status(400).json({ error: 'INVALID_FILE_TYPE' });
    }
  }

  console.error('[UNCAUGHT ERROR]', err?.stack || err);
  if (!res.headersSent) res.status(500).json({ error: 'INTERNAL' });
});

// ---------- START ----------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 Serwer działa na http://localhost:${PORT}`)
);
