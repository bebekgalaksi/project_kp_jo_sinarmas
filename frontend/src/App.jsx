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

const RootRedirect = () => {
  const { user, loading } = React.useContext(AuthContext);
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to="/ftw" replace />;
};

const App = () => {
  return (
    <AuthProvider>
      {/* Deployed under /ehfs/fittowork/ on Apache; basename keeps client-side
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
            <Route path="/ftw" element={<ProtectedRoute requiredModule="fittowork" />}>
              <Route index element={<FTWHomePage />} />
              <Route path="pekerja" element={<FTWDataPekerjaPage />} />
              <Route path="kesehatan" element={<FTWDataKesehatanPage />} />
              <Route path="rekap" element={<FTWRekapPage />} />
            </Route>

            {/* Catch All */}
            <Route path="*" element={<Navigate to="/ftw" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
