import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import SchedulePage from './pages/SchedulePage';
import DevotionalsPage from './pages/DevotionalsPage';
import GenerationsPage from './pages/GenerationsPage';
import { AuthProvider } from './auth/AuthContext';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<SchedulePage location="Sede Norte" />} />
            <Route path="suba" element={<SchedulePage location="Sede Suba" />} />
            <Route path="devocionales" element={<DevotionalsPage />} />
            <Route path="generaciones" element={<GenerationsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
