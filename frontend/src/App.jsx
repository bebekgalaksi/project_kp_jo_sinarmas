import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

// Shared Pages
import LoginPage from './pages/shared/LoginPage';
import SelectModulePage from './pages/shared/SelectModulePage';
import KelolaPenggunaPage from './pages/shared/KelolaPenggunaPage';
import AkunPage from './pages/shared/AkunPage';

// Fit To Work Pages
import FTWHomePage from './pages/fittowork/HomePage';
import FTWDataPekerjaPage from './pages/fittowork/DataPekerjaPage';
import FTWDataKesehatanPage from './pages/fittowork/DataKesehatanPage';
import FTWRekapPage from './pages/fittowork/RekapPage';

// Inspeksi Pages
import InsMenuPage from './pages/inspeksi/MenuPage';
import InsDataLokasiPage from './pages/inspeksi/DataLokasiPage';
import InsInspeksiSelectPage from './pages/inspeksi/InspeksiSelectPage';
import InsChecklistPage from './pages/inspeksi/ChecklistPage';
import InsHasilInspeksiPage from './pages/inspeksi/HasilInspeksiPage';
import InsMaintenancePage from './pages/inspeksi/MaintenancePage';

const RootRedirect = () => {
  const { user, loading } = React.useContext(AuthContext);
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roles.includes('superadmin')) return <Navigate to="/select-module" replace />;
  if (user.modules.includes('fittowork')) return <Navigate to="/fittowork" replace />;
  if (user.modules.includes('inspeksi')) return <Navigate to="/inspeksi" replace />;
  return <Navigate to="/login" replace />;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Root Redirect */}
          <Route path="/" element={<RootRedirect />} />

          {/* Shared Protected Routes (Superadmin or general) */}
          <Route element={<ProtectedRoute requiredModule={null} />}>
            <Route path="/select-module" element={<SelectModulePage />} />
            <Route path="/akun" element={<AkunPage />} />
            {/* We map /admin/users to KelolaPengguna, but Superadmin accesses it. */}
            <Route path="/admin/users" element={<KelolaPenggunaPage />} />
          </Route>

          {/* Fit to Work Routes */}
          <Route path="/fittowork" element={<ProtectedRoute requiredModule="fittowork" />}>
            <Route index element={<FTWHomePage />} />
            <Route path="pekerja" element={<FTWDataPekerjaPage />} />
            <Route path="kesehatan" element={<FTWDataKesehatanPage />} />
            <Route path="rekap" element={<FTWRekapPage />} />
          </Route>

          {/* Inspeksi Routes */}
          <Route path="/inspeksi" element={<ProtectedRoute requiredModule="inspeksi" />}>
            <Route index element={<InsMenuPage />} />
            <Route path="lokasi" element={<InsDataLokasiPage />} />
            <Route path="checklist-select" element={<InsInspeksiSelectPage />} />
            <Route path="checklist/:type" element={<InsChecklistPage />} />
            <Route path="hasil" element={<InsHasilInspeksiPage />} />
            <Route path="maintenance" element={<InsMaintenancePage />} />
          </Route>

          {/* Catch All */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
