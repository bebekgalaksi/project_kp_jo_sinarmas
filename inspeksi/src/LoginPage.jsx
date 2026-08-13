import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LoginPage.css';

export default function LoginPage() {
  const [namaLengkap, setNamaLengkap] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!namaLengkap.trim() || !password.trim()) {
      setError('Nama lengkap dan password wajib diisi.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_lengkap: namaLengkap.trim(),
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // 401 dari backend → credentials salah
        setError(
          response.status === 401
            ? 'Nama lengkap atau password salah.'
            : data.detail || 'Terjadi kesalahan pada server.'
        );
        return;
      }

      // Login berhasil → simpan nama, role, userId & redirect ke menu
      // Real backend returns TokenResponse: { access_token, token_type, user }
      const u = data.user || data;
      sessionStorage.setItem('userName', u.nama_lengkap || u.user?.nama_lengkap || '');
      sessionStorage.setItem('userRole', u.role || u.user?.role || '');
      sessionStorage.setItem('userId', u.user_id ?? u.user?.user_id ?? '');
      if (data.access_token) {
        sessionStorage.setItem('accessToken', data.access_token);
      }
      navigate('/menu');
    } catch (err) {
      // Network error / server tidak jalan
      setError('Tidak dapat terhubung ke server. Pastikan backend berjalan.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-root">
      <div className="login-container">
        <p className="brand-label">SINARMAS</p>
        <h1 className="brand-title">INSPEKSI</h1>
        <p className="brand-subtitle">Masuk untuk membuka sesi inspeksi.</p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="nama-lengkap" className="field-label">
              NAMA LENGKAP
            </label>
            <input
              id="nama-lengkap"
              type="text"
              className={`field-input ${error ? 'input-error' : ''}`}
              placeholder="Masukkan nama lengkap"
              value={namaLengkap}
              onChange={(e) => { setNamaLengkap(e.target.value); setError(''); }}
              autoComplete="name"
              disabled={isLoading}
            />
          </div>

          <div className="field-group">
            <label htmlFor="password" className="field-label">
              PASSWORD
            </label>
            <input
              id="password"
              type="password"
              className={`field-input ${error ? 'input-error' : ''}`}
              placeholder="••••••"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              autoComplete="current-password"
              disabled={isLoading}
            />
          </div>

          {/* Error message */}
          {error && (
            <div className="login-error" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="login-error-icon">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <button
            id="enter-btn"
            type="submit"
            className={`enter-btn ${isLoading ? 'loading' : ''}`}
            disabled={isLoading}
          >
            <span className="enter-btn-text">
              {isLoading ? 'MASUK…' : 'MASUK'}
            </span>
            {isLoading && <span className="enter-btn-shimmer" />}
          </button>
        </form>
      </div>
    </div>
  );
}
