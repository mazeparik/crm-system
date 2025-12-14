// server/routes/firmy.js
'use strict';

const express = require('express');
const https = require('https');

const router = express.Router();

const OC_API_KEY = process.env.OPENCORP_API_KEY || '';

function callOpenCorporates(query, res) {
  const q = (query || '').trim();

  // менше 2 символів – не чіпаємо API, просто порожній список
  if (!q || q.length < 2) {
    return res.json([]);
  }

  if (!OC_API_KEY) {
    console.error('Brak OPENCORP_API_KEY w zmiennych środowiskowych!');
    return res.status(500).json({ error: 'MISSING_OPENCORP_API_KEY' });
  }

  const url =
    'https://api.opencorporates.com/v0.4/companies/search' +
    `?q=${encodeURIComponent(q)}` +
    '&country_code=pl' +
    `&api_token=${encodeURIComponent(OC_API_KEY)}`;

  console.log('OpenCorporates URL:', url);

  https
    .get(url, (ocRes) => {
      let body = '';

      ocRes.on('data', (chunk) => {
        body += chunk;
      });

      ocRes.on('end', () => {
        // якщо OpenCorporates повернув не 2xx – виводимо це явно
        if (ocRes.statusCode < 200 || ocRes.statusCode >= 300) {
          console.error(
            'OpenCorporates non-2xx:',
            ocRes.statusCode,
            body.slice(0, 300)
          );
          return res.status(500).json({
            error: 'OPENCORP_NON_200',
            status: ocRes.statusCode,
          });
        }

        try {
          const data = JSON.parse(body);
          const companies = data?.results?.companies || [];

          const simplified = companies.map((item) => {
            const c = item.company || {};
            const address =
              c.registered_address_in_full ||
              c.registered_address ||
              null;

            return {
              id:
                c.company_number ||
                `${c.jurisdiction_code || 'pl'}-${c.name}`,
              nazwa: c.name || '',
              nip: c.identification_number || null,
              adres: address,
            };
          });

          res.json(simplified);
        } catch (err) {
          console.error('OpenCorporates parse error:', err, body.slice(0, 300));
          res.status(500).json({ error: 'OPENCORP_PARSE_ERROR' });
        }
      });
    })
    .on('error', (err) => {
      console.error('OpenCorporates request error:', err);
      res.status(500).json({ error: 'OPENCORP_REQUEST_ERROR' });
    });
}

// GET /api/firmy?q=...
router.get('/', (req, res) => {
  callOpenCorporates(req.query.q, res);
});

// GET /api/firmy/search?q=...
router.get('/search', (req, res) => {
  callOpenCorporates(req.query.q, res);
});

module.exports = router;
