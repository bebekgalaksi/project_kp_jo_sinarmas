import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './SelectModulePage.css';

const ALL_MODULES = [
  {
    id: 'fittowork',
    title: 'FIT TO WORK',
    image: `${import.meta.env.BASE_URL}ftw_ppkklogo.png`,
    path: '/ftw',
    modules: ['fittowork'],
  },
  {
    id: 'akun',
    title: 'PROFIL AKUN',
    image: `${import.meta.env.BASE_URL}account.png`,
    path: '/akun',
    modules: ['fittowork'],
  },
];

const SelectModulePage = () => {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const userModules = user?.modules || [];
  const isSuperadmin = roles.includes('superadmin');

  const visibleModules = isSuperadmin
    ? ALL_MODULES
    : ALL_MODULES.filter((m) => m.modules.some((mod) => userModules.includes(mod)));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="select-module-root">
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
      <main className="select-module-main">
        <div className="select-module-intro">
          <h1 className="select-module-title">Pilih Modul</h1>
        </div>

        <div className="select-module-grid">
          {visibleModules.map((item, idx) => (
            <button
              key={item.id}
              id={`module-card-${item.id}`}
              className="select-module-card"
              style={{ animationDelay: `${idx * 0.1}s` }}
              onClick={() => navigate(item.path)}
            >
              <div className="select-module-card-image-wrap">
                <img src={item.image} alt={item.title} className="select-module-card-img" />
              </div>
              <div className="select-module-card-body">
                <h2 className="select-module-card-title">{item.title}</h2>
              </div>
              <div className="select-module-card-arrow">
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
};

export default SelectModulePage;
