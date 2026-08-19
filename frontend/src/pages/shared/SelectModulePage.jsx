import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './SelectModulePage.css';

const ALL_MODULES = [
  {
    id: 'fittowork',
    title: 'FIT TO WORK',
    image: '/ppkklogo.png',
    path: '/fittowork',
    modules: ['fittowork'],
  },
  {
    id: 'inspeksi',
    title: 'INSPEKSI',
    image: '/istockphoto-1256489977-612x612.jpg',
    path: '/inspeksi',
    modules: ['inspeksi'],
  },
  {
    id: 'akun',
    title: 'PROFIL AKUN',
    image: '/pekerja-img.png',
    path: '/akun',
    modules: ['fittowork', 'inspeksi'], // accessible to everyone since they will have at least one of these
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
      <header className="select-module-header">
        <span className="select-module-brand">SINARMAS</span>
        <div className="select-module-header-right">
          <span className="select-module-user">{userName}</span>
          <button id="sign-out-btn" className="select-module-signout-btn" onClick={handleLogout}>
            SIGN OUT
          </button>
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
