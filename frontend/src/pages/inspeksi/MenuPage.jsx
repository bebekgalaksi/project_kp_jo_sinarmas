import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './MenuPage.css';

const ALL_MENUS = [
  {
    id: '01',
    title: 'CHECKLIST',
    image: '/istockphoto-1256489977-612x612.jpg',
    path: '/inspeksi/checklist-select',
    roles: ['ins_inspektor', 'ins_supervisor', 'superadmin'],
  },
  {
    id: '02',
    title: 'HASIL INSPEKSI',
    image: '/26ba8fb4.Foto.060925.png',
    path: '/inspeksi/hasil',
    roles: ['ins_inspektor', 'ins_supervisor', 'superadmin'],
  },
  {
    id: '03',
    title: 'DATA LOKASI',
    image: '/lokasi-logo-red-map-location-icon-map-png-0.png',
    path: '/inspeksi/lokasi',
    roles: ['ins_supervisor', 'superadmin'],
  },
  {
    id: '04',
    title: 'MAINTENANCE',
    image: '/linear-icon-data-maintenance-computing-600nw-1118321501.webp',
    path: '/inspeksi/maintenance',
    roles: ['ins_inspektor', 'ins_supervisor', 'superadmin'],
  },
];

export default function MenuPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const userModules = user?.modules || [];
  const canSwitchModule = isSuperadmin || userModules.length > 1;

  const allowedMenus = ALL_MENUS.filter((item) =>
    item.roles.some((role) => roles.includes(role))
  );

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="menu-root">
      {/* ── Header ── */}
      <header className="menu-header">
        <span className="menu-brand">SINARMAS</span>
        <div className="menu-header-right">
          <span className="menu-user-name">{userName}</span>
          {canSwitchModule && (
            <button
              className="menu-switch-btn"
              onClick={() => navigate('/select-module')}
            >
              GANTI MODUL
            </button>
          )}
          <button id="sign-out-btn" className="menu-signout-btn" onClick={handleLogout}>
            SIGN OUT
          </button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="menu-main">
        <div className="menu-intro">
          <h1 className="menu-title">Inspeksi</h1>
        </div>

        <div className="menu-grid">
          {allowedMenus.map((item, idx) => (
            <button
              key={item.id}
              id={`menu-card-${item.id}`}
              className="menu-card"
              style={{ animationDelay: `${idx * 0.1}s` }}
              onClick={() => navigate(item.path)}
            >
              <div className="menu-card-image-wrap">
                <img src={item.image} alt={item.title} className="menu-card-img" />
              </div>
              <div className="menu-card-body">
                <h2 className="menu-card-title">{item.title}</h2>
              </div>
              <div className="menu-card-arrow">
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
