// src/App.js
import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';

import AuthPage from './pages/AuthPage';
import RegisterForm from './pages/RegisterForm';
import LoginForm from './pages/LoginForm';
import MainPage from './pages/MainPage';
import ProtectedRoute from './pages/ProtectedRoute';
import ResetPasswordForm from './pages/ResetPasswordForm';

const App = () => {
  return (
    <Router>
      <Routes>
        {/* Екран логіну / реєстрації */}
        <Route path="/" element={<AuthPage />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/reset-password" element={<ResetPasswordForm />} />

        {/* Захищений дашборд */}
        <Route
          path="/dashboard/*"
          element={
            <ProtectedRoute>
              <MainPage />
            </ProtectedRoute>
          }
        >
          <Route
            index
            element={<div style={{ padding: 16 }}>Witaj w panelu</div>}
          />
        </Route>
      </Routes>
    </Router>
  );
};

export default App;
