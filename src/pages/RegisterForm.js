import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { getCurrentUser } from '../utils/auth';

const RegisterForm = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const navigate = useNavigate();

  // Frontend guard – тільки admin може тут бути
  useEffect(() => {
    const user = getCurrentUser();
    if (!user || user.role !== 'admin') {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('');

    try {
      const res = await api.post('/api/register', { email });

      if (res.data?.ok) {
        setStatus('Użytkownik został dodany. Hasło wysłane na e-mail.');
        setEmail('');
      } else {
        setStatus('Rejestracja zakończona, ale odpowiedź nie była prawidłowa.');
      }
    } catch (error) {
      console.error('Register error:', error);

      if (error.response?.status === 403) {
        setStatus('Tylko administrator może dodawać nowych użytkowników.');
      } else if (error.response?.data?.error) {
        setStatus(error.response.data.error);
      } else {
        setStatus('Nie udało się zarejestrować użytkownika.');
      }
    }
  };

  return (
    <div style={{ maxWidth: '400px', margin: '0 auto', padding: '1rem' }}>
      <h2>Dodaj użytkownika (admin)</h2>

      <form onSubmit={handleSubmit}>
        <label>Email:</label>
        <input
          type="email"
          value={email}
          required
          onChange={(e) => setEmail(e.target.value)}
          style={{
            width: '100%',
            padding: '0.5rem',
            marginBottom: '1rem',
          }}
        />

        <button type="submit" style={{ padding: '0.5rem 1rem' }}>
          Zarejestruj
        </button>
      </form>

      {status && (
        <p
          style={{
            marginTop: '1rem',
            color: status.startsWith('Użytkownik') ? 'green' : 'red',
          }}
        >
          {status}
        </p>
      )}
    </div>
  );
};

export default RegisterForm;
