const mysql = require('mysql2');
require('dotenv').config();

const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'crm_system',
});

db.connect((err) => {
  if (err) {
    console.error('Błąd połączenia z bazą:', err);
  } else {
    console.log('Połączono z bazą danych MySQL');
  }
});

module.exports = db;
