import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './LoginPage';
import HomePage from './HomePage';
import DataPekerjaPage from './DataPekerjaPage';
import DataKesehatanPage from './DataKesehatanPage';
import RekapPage from './RekapPage';
import KelolaPenggunaPage from './KelolaPenggunaPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/data-pekerja" element={<DataPekerjaPage />} />
        <Route path="/data-kesehatan-pekerja" element={<DataKesehatanPage />} />
        <Route path="/rekap-kondisi-pekerja" element={<RekapPage />} />
        <Route path="/kelola-pengguna" element={<KelolaPenggunaPage />} />
        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
