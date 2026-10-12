import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';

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
import FTWPanduanPage from './pages/fittowork/PanduanPage';

const RootRedirect = () => {
  const { user, loading } = React.useContext(AuthContext);
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to="/select-module" replace />;
};

const App = () => {
  return (
    <AuthProvider>
      {/* Deployed under /ehfs/ on Apache/Nginx; basename keeps client-side
          routing + <Navigate>/navigate() paths inside that subpath. */}
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ErrorBoundary>
          <Routes>
            {/* Public Route */}
            <Route path="/login" element={<LoginPage />} />

            {/* Root Redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Shared Protected Routes (Superadmin or general) */}
            <Route element={<ProtectedRoute requiredModule={null} />}>
              <Route path="/select-module" element={<SelectModulePage />} />
              <Route path="/akun" element={<AkunPage />} />
              <Route path="/admin/users" element={<KelolaPenggunaPage />} />
            </Route>

            {/* Fit to Work Routes */}
            <Route path="/fittowork" element={<ProtectedRoute requiredModule="fittowork" />}>
              <Route index element={<FTWHomePage />} />
              <Route path="pekerja" element={<FTWDataPekerjaPage />} />
              <Route path="kesehatan" element={<FTWDataKesehatanPage />} />
              <Route path="rekap" element={<FTWRekapPage />} />
              <Route path="panduan" element={<FTWPanduanPage />} />
            </Route>

            {/* Backward compatibility & aliases */}
            <Route path="/ftw" element={<Navigate to="/fittowork" replace />} />
            <Route path="/ftw/pekerja" element={<Navigate to="/fittowork/pekerja" replace />} />
            <Route path="/ftw/kesehatan" element={<Navigate to="/fittowork/kesehatan" replace />} />
            <Route path="/ftw/rekap" element={<Navigate to="/fittowork/rekap" replace />} />
            <Route path="/ftw/panduan" element={<Navigate to="/fittowork/panduan" replace />} />
            <Route path="/fittowork/select-module" element={<Navigate to="/select-module" replace />} />
            <Route path="/fittowork/login" element={<Navigate to="/login" replace />} />

            {/* Panduan Documentation Route Alias */}
            <Route path="/panduan" element={<Navigate to="/fittowork/panduan" replace />} />

            {/* Catch All */}
            <Route path="*" element={<Navigate to="/select-module" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
