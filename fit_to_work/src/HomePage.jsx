import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSession, getRole, getToken } from './api';
import './HomePage.css';

// Definisi semua menu beserta role yang boleh mengaksesnya
const ALL_ITEMS = [
  {
    id: '01',
    title: 'DATA PEKERJA',
    image: '/pekerja-img.png',
    path: '/data-pekerja',
    roles: ['petugas_medis', 'safety', 'master'],
  },
  {
    id: '02',
    title: 'DATA KESEHATAN PEKERJA',
    image: '/kesehatan.png',
    path: '/data-kesehatan-pekerja',
    roles: ['petugas_medis', 'master'],
  },
  {
    id: '03',
    title: 'REKAP KONDISI PEKERJA',
    image: '/6820807.png',
    path: '/rekap-kondisi-pekerja',
    roles: ['petugas_medis', 'ehfs', 'master'],
  },
  {
    id: '04',
    title: 'KELOLA PENGGUNA',
    image: '/ppkklogo.png',
    path: '/kelola-pengguna',
    roles: ['master'],
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const userName = sessionStorage.getItem('userName') || '-';
  const role = getRole();

  // Guard: jika belum login → kembali ke halaman login
  useEffect(() => {
    if (!getToken()) {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  // Filter menu berdasarkan role yang sedang login
  const visibleItems = ALL_ITEMS.filter(
    (item) => role && item.roles.includes(role)
  );

  const handleSignOut = () => {
    clearSession();
    navigate('/');
  };

  return (
    <div className="home-root">
      {/* ── Header ── */}
      <header className="home-header">
        <span className="home-brand">SINARMAS</span>
        <div className="home-header-right">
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
