import React, { useState, useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import './LoginPage.css';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useContext(AuthContext);
  
  const from = location.state?.from?.pathname;

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Mohon isi username dan password');
      return;
    }
    
    setIsLoading(true);
    setError('');

    try {
      const userData = await login(username, password);
      
      // Navigate based on their allowed modules or previous location
      if (from && from !== '/' && from !== '/login') {
        navigate(from, { replace: true });
        return;
      }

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
        setError('Username atau password tidak valid');
      } else {
        setError('Gagal terhubung ke server');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-root">
      <div className="login-container">
        <div className="login-logo">
          <div style={{fontSize: "2rem", fontWeight: "bold", color: "#f97316"}}>SMART</div>
        </div>
        <div className="login-brand">
          <h1 className="brand-title">Inspeksi &amp; Fit to Work</h1>
          <p className="brand-subtitle">Masukkan kredensial Anda untuk melanjutkan</p>
        </div>

        {error && <div className="login-error" role="alert">{error}</div>}

        <form className="login-form" onSubmit={handleLogin}>
          <div className="field-group">
            <label className="field-label">Username</label>
            <input 
              className="field-input"
              type="text" 
              placeholder="nama_lengkap / username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label">Password</label>
            <div className="password-input-wrap">
              <input 
                className="field-input"
                type={showPassword ? "text" : "password"} 
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {/* <button 
                type="button" 
                className="btn-toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button> */}
            </div>
          </div>

          <button type="submit" className="enter-btn" disabled={isLoading}>
            {isLoading ? (
              <span className="enter-btn-text">
                <Loader2 size={18} className="spin" /> Memproses...
              </span>
            ) : (
              <span className="enter-btn-text">Masuk</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;

