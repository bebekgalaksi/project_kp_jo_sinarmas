import React, { useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar({ activeModule = 'Fit to Work', showTabs = true }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const canSwitchModule = Boolean(user);

  const getRoleLabel = () => {
    if (isSuperadmin || roles.includes('superadmin')) return 'Superadmin';
    if (roles.includes('ftw_petugas_medis') || roles.includes('medis')) return 'Petugas_Medis';
    if (roles.includes('ftw_ehfs') || roles.includes('ehfs')) return 'EHFS';
    return roles[0] || 'User';
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Determine if we are in Fit to Work module context
  const isFtw = activeModule === 'Fit to Work' || location.pathname.startsWith('/fittowork') || location.pathname.startsWith('/panduan');

  return (
    <header className="navbar-root">
      <div className="navbar-container">
        {/* Left Section: Brand Logo */}
        <div className="navbar-left">
          <Link to="/select-module" className="navbar-brand" title="Ke Halaman Pilihan Modul">
            <img
              src={`${import.meta.env.BASE_URL}Logo_Sinarmas_Agribusiness_Food.svg`}
              alt="Sinarmas Agribusiness and Food"
              className="navbar-brand-logo"
            />
          </Link>
        </div>

        {/* Right Section: Controls & Profile */}
        <div className="navbar-right">
          {/* Tombol Ganti Modul (tampil jika bukan di halaman pilih modul) */}
          {canSwitchModule && location.pathname !== '/select-module' && (
            <button
              id="switch-module-btn"
              className="navbar-action-btn switch-module-btn"
              onClick={() => navigate('/select-module')}
              title="Pindah atau ganti modul aplikasi"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
                <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
                <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
                <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
              </svg>
              <span>Ganti Modul</span>
            </button>
          )}

          <div className="user-profile" title="Profil Pengguna (Klik untuk ke Profil Akun)" onClick={() => navigate('/akun')} style={{ cursor: 'pointer' }}>
            <div className="user-avatar">{userName.charAt(0).toUpperCase()}</div>
            <div className="user-info">
              <span className="user-name">{userName}</span>
              <span className="user-role-label">{getRoleLabel()}</span>
            </div>
          </div>

          <button id="sign-out-btn" className="signout-btn" onClick={handleLogout} title="Keluar dari Akun">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 4, verticalAlign: 'middle' }}>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export { Navbar as AppHeader };
