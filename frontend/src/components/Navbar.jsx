import React, { useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar({ activeModule }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const userModules = user?.modules || [];
  const canSwitchModule = isSuperadmin || userModules.length > 1;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar-root">
      <div className="navbar-container">
        {/* Left Section: Brand & Module Title */}
        <div className="navbar-left">
          <Link to="/" className="navbar-brand">
            <span className="brand-dot"></span>
            <span className="brand-text">SINARMAS</span>
            <span className="brand-sub">EHFS</span>
          </Link>

          {activeModule && (
            <div className={`module-badge ${activeModule.toLowerCase().replace(/\s+/g, '-')}`}>
              {activeModule}
            </div>
          )}
        </div>

        {/* Center Section: Navigation Links based on active module */}
        <nav className="navbar-nav">
          {activeModule === 'Fit to Work' && (
            <>
              <Link to="/fittowork" className={`nav-link ${location.pathname === '/fittowork' ? 'active' : ''}`}>
                Home
              </Link>
              {(roles.includes('ftw_petugas_medis') || roles.includes('ftw_safety') || isSuperadmin) && (
                <Link to="/fittowork/pekerja" className={`nav-link ${location.pathname === '/fittowork/pekerja' ? 'active' : ''}`}>
                  Data Pekerja
                </Link>
              )}
              {(roles.includes('ftw_petugas_medis') || isSuperadmin) && (
                <Link to="/fittowork/kesehatan" className={`nav-link ${location.pathname === '/fittowork/kesehatan' ? 'active' : ''}`}>
                  Data Kesehatan
                </Link>
              )}
              {(roles.includes('ftw_petugas_medis') || roles.includes('ftw_ehfs') || isSuperadmin) && (
                <Link to="/fittowork/rekap" className={`nav-link ${location.pathname === '/fittowork/rekap' ? 'active' : ''}`}>
                  Rekap Kondisi
                </Link>
              )}
            </>
          )}

          {activeModule === 'Inspeksi' && (
            <>
              <Link to="/inspeksi" className={`nav-link ${location.pathname === '/inspeksi' ? 'active' : ''}`}>
                Menu Utama
              </Link>
              <Link to="/inspeksi/checklist-select" className={`nav-link ${location.pathname.startsWith('/inspeksi/checklist') ? 'active' : ''}`}>
                Checklist
              </Link>
              <Link to="/inspeksi/hasil" className={`nav-link ${location.pathname === '/inspeksi/hasil' ? 'active' : ''}`}>
                Hasil Inspeksi
              </Link>
              {(roles.includes('ins_supervisor') || isSuperadmin) && (
                <Link to="/inspeksi/lokasi" className={`nav-link ${location.pathname === '/inspeksi/lokasi' ? 'active' : ''}`}>
                  Data Lokasi
                </Link>
              )}
              <Link to="/inspeksi/maintenance" className={`nav-link ${location.pathname === '/inspeksi/maintenance' ? 'active' : ''}`}>
                Maintenance
              </Link>
            </>
          )}
        </nav>

        {/* Right Section: Controls & Profile */}
        <div className="navbar-right">
          {isSuperadmin && (
            <Link to="/admin/users" className={`admin-users-btn ${location.pathname === '/admin/users' ? 'active' : ''}`}>
              ⚙️ Kelola Pengguna
            </Link>
          )}

          {canSwitchModule && (
            <button className="switch-module-btn" onClick={() => navigate('/select-module')}>
              ⇄ Ganti Modul
            </button>
          )}

          <div className="user-profile">
            <div className="user-avatar">{userName.charAt(0).toUpperCase()}</div>
            <div className="user-info">
              <span className="user-name">{userName}</span>
              <span className="user-role-label">{isSuperadmin ? 'Superadmin' : roles[0] || 'User'}</span>
            </div>
          </div>

          <button id="sign-out-btn" className="signout-btn" onClick={handleLogout} title="Keluar dari Aplikasi">
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
