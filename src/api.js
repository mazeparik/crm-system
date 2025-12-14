// src/api.js
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000',
  withCredentials: true,   // щоб кукі сесії ходили з кожним запитом
  timeout: 10000
});

export default api;
