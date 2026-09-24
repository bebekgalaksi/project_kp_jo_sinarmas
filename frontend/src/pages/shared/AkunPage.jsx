import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { customFetch as fetch } from '../../api/fetchWrapper';
import './AkunPage.css';

export default function AkunPage() {
  const navigate = useNavigate();
  const { user, login, logout } = useContext(AuthContext);
  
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
      <header className="app-header">
        <div className="app-header-container">
          <div className="app-header-brand-wrap">
            <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="header-brand-logo" />
            <span className="dp-header-brand">PORTAL EHFS</span>
          </div>

          <div className="app-header-right">
            <div className="app-header-user">
              <span className="app-header-avatar">{namaLengkap ? namaLengkap.charAt(0).toUpperCase() : '?'}</span>
              <span className="app-header-username">{namaLengkap || 'Pengguna'}</span>
            </div>
            <button
              className="app-subpage-back-btn"
              onClick={() => navigate('/select-module')}
              title="Pindah ke pilihan modul"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <polyline points="16 3 21 3 21 8" />
                <line x1="4" y1="20" x2="21" y2="3" />
                <polyline points="21 16 21 21 16 21" />
                <line x1="15" y1="15" x2="21" y2="21" />
                <line x1="4" y1="4" x2="9" y2="9" />
              </svg>
              <span>Ganti Modul</span>
            </button>
            <button
              id="sign-out-btn"
              className="app-btn-signout"
              onClick={() => { logout(); navigate('/login'); }}
              title="Keluar dari akun"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="dp-main" style={{ minHeight: 'calc(100vh - 65px)' }}>
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate(-1)} title="Kembali ke halaman sebelumnya">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Kembali</span>
            </button>
            <div className="app-subpage-divider"></div>
            <div>
              <span className="app-subpage-breadcrumb">Akun Pengguna</span>
              <h1 className="dp-page-title" style={{ margin: 0 }}>Profil Akun</h1>
            </div>
          </div>
        </div>

        <div className="akun-container" style={{ margin: '1.5rem auto 0', width: '100%' }}>
          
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
