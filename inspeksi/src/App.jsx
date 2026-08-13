import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './LoginPage';
import MenuPage from './MenuPage';
import InspeksiSelectPage from './InspeksiSelectPage';
import ChecklistPage from './ChecklistPage';
import HasilInspeksiPage from './HasilInspeksiPage';
import DataLokasiPage from './DataLokasiPage';
import MaintenancePage from './MaintenancePage';
import KelolaPenggunaPage from './KelolaPenggunaPage';

const ProtectedRoute = ({ children }) => {
  const userName = sessionStorage.getItem('userName');
  if (!userName) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const MasterRoute = ({ children }) => {
  const userName = sessionStorage.getItem('userName');
  const userRole = (sessionStorage.getItem('userRole') || '').toLowerCase();
  if (!userName) return <Navigate to="/" replace />;
  if (userRole !== 'master') return <Navigate to="/menu" replace />;
  return children;
};



function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"              element={<LoginPage />} />
        <Route path="/menu"          element={<ProtectedRoute><MenuPage /></ProtectedRoute>} />
        <Route path="/inspeksi"      element={<ProtectedRoute><InspeksiSelectPage /></ProtectedRoute>} />
        <Route path="/inspeksi/:type" element={<ProtectedRoute><ChecklistPage /></ProtectedRoute>} />
        <Route path="/hasil-inspeksi" element={<ProtectedRoute><HasilInspeksiPage /></ProtectedRoute>} />
        <Route path="/data-lokasi"   element={<ProtectedRoute><DataLokasiPage /></ProtectedRoute>} />
        <Route path="/maintenance"   element={<ProtectedRoute><MaintenancePage /></ProtectedRoute>} />
        <Route path="/kelola-pengguna" element={<MasterRoute><KelolaPenggunaPage /></MasterRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;