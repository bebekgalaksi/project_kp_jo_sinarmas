import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './MenuPage.css';

const MENUS = [
  {
    id: '01',
    title: 'CHECKLIST',
    image: '/inspeksi_checklist.jpg',
  },
  {
    id: '02',
    title: 'HASIL INSPEKSI',
    image: '/inspeksi_hasilinspeksi.png',
  },
  {
    id: '03',
    title: 'DATA LOKASI',
    image: '/inspeksi_datalokasi.png',
  },
  {
    id: '04',
    title: 'MAINTENANCE',
    image: '/inspeksi_maintenance.webp',
  },
];

export default function MenuPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const allowedMenus = MENUS.filter(item => {
    if (item.id === '03') { // Data Lokasi
      return roles.includes('ins_supervisor') || roles.includes('superadmin');
    }
    return true; // Checklist, Hasil Inspeksi & Maintenance
  });

  return (
    <div className="menu-root">
      {/* Header */}
      <header className="menu-header">
        <span className="menu-brand">SINARMAS</span>
        <div className="menu-header-right">
          <button 
            className="menu-signout-btn" 
            style={{ marginRight: '10px', background: '#3b82f6' }}
            onClick={() => navigate('/select-module')}
          >
            Modul Lain
          </button>
          <span className="menu-user-email">{userName}</span>
          <button id="sign-out-btn" className="menu-signout-btn" onClick={handleSignOut}>
            SIGN OUT
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="menu-main">
        <div className="menu-intro">
          <h1 className="menu-title">Menu</h1>
        </div>

        <div className="menu-grid">
          {allowedMenus.map((item, idx) => (
            <button
              key={item.id}
              id={`menu-card-${item.id}`}
              className="menu-card"
              style={{ animationDelay: `${idx * 0.1}s` }}
              onClick={() => {
                if (item.id === '01') navigate('/inspeksi/checklist-select');
                if (item.id === '02') navigate('/inspeksi/hasil');
                if (item.id === '03') navigate('/inspeksi/lokasi');
                if (item.id === '04') navigate('/inspeksi/maintenance');
              }}
            >
              <div className="menu-card-image-wrap">
                <img src={item.image} alt={item.title} className="menu-card-img" />
              </div>
              <div className="menu-card-body">
                <h2 className="menu-card-title">{item.title}</h2>
              </div>
              <div className="menu-card-arrow">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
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
