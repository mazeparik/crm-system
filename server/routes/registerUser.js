const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
require('dotenv').config(); // pozwala czytać dane z .env

// Konfiguracja transportera e-mail (z .env)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Generator losowego hasła
function generujHaslo(dlugosc = 10) {
  const znaki = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let haslo = '';
  for (let i = 0; i < dlugosc; i++) {
    haslo += znaki.charAt(Math.floor(Math.random() * znaki.length));
  }
  return haslo;
}

// Endpoint rejestracji
router.post('/', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Brakuje adresu e-mail' });

  try {
    const plainPassword = generujHaslo();
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    // Sprawdzenie, czy użytkownik już istnieje
    db.query('SELECT * FROM users WHERE email = ?', [email], (err, results) => {
      if (err) return res.status(500).json({ error: 'Błąd zapytania do bazy' });
      if (results.length > 0) {
        return res.status(400).json({ error: 'Użytkownik już istnieje' });
      }

      // Dodanie do bazy
      db.query('INSERT INTO users (email, password_hash) VALUES (?, ?)', [email, hashedPassword], async (err2) => {
        if (err2) return res.status(500).json({ error: 'Błąd zapisu użytkownika' });

        // Wysłanie maila
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: email,
          subject: 'Dostęp do systemu CRM',
          text: `Witaj!\n\nZarejestrowano Cię w systemie CRM.\n\nDane logowania:\nEmail: ${email}\nHasło: ${plainPassword}\n\nZaloguj się na stronie CRM i zmień hasło po pierwszym logowaniu.`
        });

        res.json({ message: 'Użytkownik zarejestrowany i mail z hasłem wysłany.' });
      });
    });
  } catch (error) {
    console.error('Błąd rejestracji:', error);
    res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
});

module.exports = router;
