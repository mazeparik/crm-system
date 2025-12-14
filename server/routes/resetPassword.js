// server/routes/resetPassword.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
require('dotenv').config();

// ЯКЩО у вас у таблиці users колонка називається ІНАКШЕ (напр. 'password_hash'),
// змініть нижче на 'password_hash' або додайте PASSWORD_COLUMN у .env
const PASSWORD_COLUMN = process.env.PASSWORD_COLUMN || 'password';

// Прямий SMTP – стабільніше, ніж service:'gmail'
const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,          // якщо у мережі блокується 465 – спробуйте 587 + secure:false
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,   // обов’язково App Password!
    pass: process.env.EMAIL_PASS
  }
});

// Перевірка SMTP під час старту
transporter.verify((err, success) => {
  if (err) {
    console.error('SMTP VERIFY ERROR:', err);
  } else {
    console.log('SMTP connection OK');
  }
});

function generatePassword(length = 10) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let out = '';
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

router.post('/', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Brakuje adresu e-mail' });

  db.query('SELECT id FROM users WHERE email = ?', [email], async (err, rows) => {
    if (err) {
      console.error('DB ERROR (select user):', err);
      return res.status(500).json({ error: 'Błąd bazy danych' });
    }
    if (rows.length === 0) return res.status(404).json({ error: 'Użytkownik nie istnieje' });

    const newPassword = generatePassword();
    const hash = await bcrypt.hash(newPassword, 10);

    const updateSql = `UPDATE users SET ${PASSWORD_COLUMN} = ? WHERE email = ?`;
    db.query(updateSql, [hash, email], async (err2) => {
      if (err2) {
        console.error('DB ERROR (update password):', err2);
        return res.status(500).json({ error: 'Błąd aktualizacji hasła' });
      }

      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,   // має збігатися з EMAIL_USER
          to: email,
          subject: 'Reset hasła do systemu CRM',
          text: `Twoje nowe hasło: ${newPassword}`
        });
        res.json({ message: 'Nowe hasło zostało wysłane na e-mail' });
      } catch (mailErr) {
        console.error('MAIL SEND ERROR:', {
          message: mailErr?.message,
          code: mailErr?.code,
          command: mailErr?.command,
          response: mailErr?.response,
          responseCode: mailErr?.responseCode
        });
        res.status(500).json({ error: 'Nie udało się wysłać wiadomości e-mail' });
      }
    });
  });
});

module.exports = router;
