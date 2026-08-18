import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './HomePage.css';

// Definisi semua menu beserta role yang boleh mengaksesnya
const ALL_ITEMS = [
  {
    id: '01',
    title: 'DATA PEKERJA',
    image: '/ftw_data_pekerja.png',
    path: '/fittowork/pekerja',
    roles: ['ftw_petugas_medis', 'ftw_safety', 'superadmin'],
  },
  {
    id: '02',
    title: 'DATA KESEHATAN PEKERJA',
    image: '/ftw_data_kesehatan.png',
    path: '/fittowork/kesehatan',
    roles: ['ftw_petugas_medis', 'superadmin'],
  },
  {
    id: '03',
    title: 'REKAP KONDISI PEKERJA',
    image: '/ftw_data_rekap.png',
    path: '/fittowork/rekap',
    roles: ['ftw_petugas_medis', 'ftw_ehfs', 'superadmin'],
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || '-';
  const roles = user?.roles || [];

  // Filter menu berdasarkan role yang sedang login
  const visibleItems = ALL_ITEMS.filter((item) =>
    item.roles.some((role) => roles.includes(role))
  );

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="home-root">
      {/* ── Header ── */}
      <header className="home-header">
        <span className="home-brand">SINARMAS</span>
        <div className="home-header-right">
          <button 
            className="home-signout-btn" 
            style={{ marginRight: '10px', background: '#3b82f6' }}
            onClick={() => navigate('/select-module')}
          >
            Modul Lain
          </button>
          <span className="home-user-email">{userName}</span>
          <button id="sign-out-btn" className="home-signout-btn" onClick={handleSignOut}>
            SIGN OUT
          </button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="home-main">
        <div className="home-intro">
          <h1 className="home-title">Home</h1>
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
