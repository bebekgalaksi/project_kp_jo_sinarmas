import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { customFetch as fetch } from '../../api/fetchWrapper';
import './AkunPage.css';

export default function AkunPage() {
  const navigate = useNavigate();
  const { user, login } = useContext(AuthContext);
  
  // Guard clause for unauthenticated users
  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
    }
  }, [user, navigate]);

  const isSuperadmin = user?.roles?.includes('superadmin') || (sessionStorage.getItem('userRole') || '').toLowerCase() === 'master';

  const [namaLengkap, setNamaLengkap] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' }); // type: 'success' | 'error'

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setNamaLengkap(data.nama_lengkap || '');
          setEmail(data.email || '');
        }
      } catch (err) {
        console.error("Gagal memuat profil", err);
      } finally {
        setLoading(false);
      }
    };
    if (user) {
      fetchProfile();
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!namaLengkap.trim()) {
      setMessage({ type: 'error', text: 'Nama lengkap wajib diisi.' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const payload = {
        nama_lengkap: namaLengkap.trim(),
        email: email.trim() || null,
      };
      if (password.trim()) {
        payload.password = password;
      }

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Terjadi kesalahan saat menyimpan profil.');
      }

      setMessage({ type: 'success', text: 'Profil berhasil diperbarui!' });
      setPassword(''); // clear password field after successful update
      
      // Update session storage via context login trick or just update session storage directly
      // Since changing name affects the token conceptually, the best practice is to re-login or update sessionStorage
      sessionStorage.setItem('userName', data.nama_lengkap);
      
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="akun-root">
      <header className="akun-header">
        <div className="akun-header-left">
          <button className="akun-back-btn" onClick={() => navigate(-1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 5 5 12 12 19" />
            </svg>
            Kembali
          </button>
        </div>
        
        <div className="akun-header-center">
          <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="akun-header-logo" />
          <h1 className="akun-header-title">Profil Pengguna</h1>
        </div>

        <div className="akun-header-right">
          {/* Empty spacer for flex alignment */}
        </div>
      </header>

      <main className="akun-main">
        <div className="akun-container">
          
          <div className="akun-sidebar">
            <div className="akun-avatar">
              {namaLengkap ? namaLengkap.charAt(0).toUpperCase() : '?'}
            </div>
            <h2 className="akun-name-display">{namaLengkap || 'Pengguna'}</h2>
            <p className="akun-role-display">{isSuperadmin ? 'Master Admin' : 'Pengguna Biasa'}</p>
            
            {isSuperadmin && (
              <div className="akun-admin-panel">
                <p className="akun-admin-desc">
                  Sebagai Master, Anda memiliki akses untuk mengelola akun semua pengguna.
                </p>
                <button className="akun-manage-btn" onClick={() => navigate('/admin/users')}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                  </svg>
                  Kelola Semua Pengguna
                </button>
              </div>
            )}
          </div>

          <div className="akun-content">
            <h3 className="akun-section-title">Informasi Pribadi</h3>
            <p className="akun-section-subtitle">Perbarui data diri dan kata sandi Anda di sini.</p>

            {loading ? (
              <div className="akun-loading">Memuat data...</div>
            ) : (
              <form className="akun-form" onSubmit={handleSave}>
                {message.text && (
                  <div className={`akun-message ${message.type}`}>
                    {message.type === 'error' ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                      </svg>
                    )}
                    <span>{message.text}</span>
                  </div>
                )}

                <div className="akun-field-group">
                  <label htmlFor="namaLengkap" className="akun-label">NAMA LENGKAP <span className="akun-required">*</span></label>
                  <input
                    id="namaLengkap"
                    type="text"
                    className="akun-input"
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                  />
                </div>

                <div className="akun-field-group">
                  <label htmlFor="email" className="akun-label">EMAIL</label>
                  <input
                    id="email"
                    type="email"
                    className="akun-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contoh@email.com"
                  />
                </div>

                <div className="akun-field-group">
                  <label htmlFor="password" className="akun-label">PASSWORD BARU</label>
                  <input
                    id="password"
                    type="password"
                    className="akun-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kosongkan jika tidak ingin mengubah password"
                  />
                  <span className="akun-input-hint">Isi hanya jika Anda ingin mengganti kata sandi.</span>
                </div>

                <div className="akun-form-actions">
                  <button type="submit" className="akun-submit-btn" disabled={saving}>
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
