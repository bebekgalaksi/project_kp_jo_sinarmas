import React, { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './HomePage.css';

const ALL_ITEMS = [
  {
    id: '01',
    title: 'DATA PEKERJA',
    image: `${import.meta.env.BASE_URL}ftw_data_pekerja.png`,
    path: '/ftw/pekerja',
    roles: ['ftw_petugas_medis', 'superadmin'],
  },
  {
    id: '02',
    title: 'DATA KESEHATAN PEKERJA',
    image: `${import.meta.env.BASE_URL}ftw_data_kesehatan.png`,
    path: '/ftw/kesehatan',
    roles: ['ftw_petugas_medis', 'superadmin'],
  },
  {
    id: '03',
    title: 'REKAP KONDISI PEKERJA',
    image: `${import.meta.env.BASE_URL}ftw_data_rekap.png`,
    path: '/ftw/rekap',
    roles: ['ftw_petugas_medis', 'ftw_ehfs', 'superadmin'],
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const userModules = user?.modules || [];
  const canSwitchModule = Boolean(user);

  const visibleItems = ALL_ITEMS.filter((item) =>
    item.roles.some((role) => roles.includes(role))
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === '1' && visibleItems[0]) navigate(visibleItems[0].path);
      if (e.key === '2' && visibleItems[1]) navigate(visibleItems[1].path);
      if (e.key === '3' && visibleItems[2]) navigate(visibleItems[2].path);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visibleItems, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="home-root">
      {/* ── Header ── */}
      <header className="app-header">
        <div className="app-header-container">
          <div className="app-header-brand-wrap">
            <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="header-brand-logo" />
          </div>
          <div className="app-header-right">
            <div className="app-header-user">
              <span className="app-header-avatar">{userName.charAt(0).toUpperCase()}</span>
              <span className="app-header-username">{userName}</span>
            </div>
            {canSwitchModule && (
              <button
                id="switch-module-btn"
                className="app-btn-switch-module"
                onClick={() => navigate('/select-module')}
                title="Pindah atau ganti modul aplikasi"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 3 21 3 21 8"></polyline>
                  <line x1="4" y1="20" x2="21" y2="3"></line>
                  <polyline points="21 16 21 21 16 21"></polyline>
                  <line x1="15" y1="15" x2="21" y2="21"></line>
                  <line x1="4" y1="4" x2="9" y2="9"></line>
                </svg>
                <span>Ganti Modul</span>
              </button>
            )}
            <button id="sign-out-btn" className="app-btn-signout" onClick={handleLogout} title="Keluar dari akun">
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

      {/* ── Main ── */}
      <main className="home-main">
        <div className="home-intro">
          <h1 className="home-title">Fit to Work</h1>
        </div>

        <div className="home-grid">
          {visibleItems.map((item, idx) => (
            <button
              key={item.id}
              className="home-card"
              style={{ animationDelay: `${idx * 0.1}s` }}
              onClick={() => navigate(item.path)}
            >
              <div className="home-card-image-wrap">
                <img src={item.image} alt={item.title} className="home-card-img" />
              </div>
              <div className="home-card-body">
                <h2 className="home-card-title">{item.title}</h2>
              </div>
              <div className="home-card-arrow">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
                  strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
