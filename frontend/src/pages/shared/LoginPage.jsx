import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './LoginPage.css';

const LoginPage = () => {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Nama lengkap dan password wajib diisi.');
      return;
    }

    setIsLoading(true);
    try {
      const userData = await login(username.trim(), password);

      if (userData.roles.includes('superadmin')) {
        navigate('/select-module', { replace: true });
      } else if (userData.modules.includes('fittowork')) {
        navigate('/fittowork', { replace: true });
      } else if (userData.modules.includes('inspeksi')) {
        navigate('/inspeksi', { replace: true });
      } else {
        setError('Akun Anda tidak memiliki akses ke modul manapun.');
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 404) {
        setError('Nama lengkap atau password tidak valid.');
      } else {
        setError('Gagal terhubung ke server.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-root">
      <div className="login-container">
        <div className="brand-logo-wrap">
          <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="login-brand-logo" />
        </div>
        <h1 className="brand-title">EHFS Portal</h1>
        <p className="brand-subtitle">Masuk untuk membuka sesi Fit to Work.</p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="login-username" className="field-label">NAMA LENGKAP</label>
            <input
              id="login-username"
              type="text"
              className={`field-input${error ? ' input-error' : ''}`}
              placeholder="Masukkan nama lengkap"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(''); }}
              autoComplete="username"
              disabled={isLoading}
            />
          </div>

          <div className="field-group">
            <label htmlFor="login-password" className="field-label">PASSWORD</label>
            <input
              id="login-password"
              type="password"
              className={`field-input${error ? ' input-error' : ''}`}
              placeholder="••••••"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              autoComplete="current-password"
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="login-error" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" className="login-error-icon">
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
            className={`enter-btn${isLoading ? ' loading' : ''}`}
            disabled={isLoading}
          >
            <span className="enter-btn-text">{isLoading ? 'MASUK…' : 'MASUK'}</span>
            {isLoading && <span className="enter-btn-shimmer" />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
