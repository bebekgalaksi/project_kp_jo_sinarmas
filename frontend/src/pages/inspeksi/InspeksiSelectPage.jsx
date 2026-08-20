import { customFetch as fetch } from '../../api/fetchWrapper';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './InspeksiShared.css';
import './InspeksiSelectPage.css';

const JENIS_INSPEKSI = [
  {
    id: 'emergency-lamp',
    label: 'Emergency Lamp',
    color: '#f97316',
    image: '/inspeksi_emergencylamp.png',
  },
  {
    id: 'safety-shower',
    label: 'Safety Shower',
    color: '#f97316',
    image: '/inspeksi_safetyshower.jpg',
  },
  {
    id: 'spill-kit',
    label: 'Spill Kit',
    color: '#f97316',
    image: '/inspeksi_spillkit.png',
  },
];

export default function InspeksiSelectPage() {
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  return (
    <div className="ins-root">
      {/* ── Header ── */}
      <header className="ins-header">
        <span className="ins-brand">SINARMAS</span>
        <div className="ins-header-right">
          {/* Note: In this page we don't have user object loaded from AuthContext explicitly, but it's okay, it's just a selection screen */}
          <button className="ins-signout-btn" onClick={() => { logout(); navigate('/login'); }}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="ins-main">
        {/* Page header */}
        <div style={{ marginBottom: '1rem' }}>
          <button className="ins-back-btn" onClick={() => navigate('/inspeksi')} type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Kembali
          </button>
        </div>
        <div className="ins-page-header">
          <h1 className="ins-page-title">Pilih Jenis Inspeksi</h1>
        </div>


        <div className="isel-grid">
          {JENIS_INSPEKSI.map((item, idx) => (
            <button
              key={item.id}
              id={`jenis-${item.id}`}
              className="isel-card"
              style={{ '--accent': item.color, animationDelay: `${idx * 0.12}s` }}
              onClick={() => navigate(`/inspeksi/checklist/${item.id}`)}
            >

              {/* Image */}
              <div className="isel-card-image-wrap">
                <img src={item.image} alt={item.label} className="isel-card-img" />
              </div>

              {/* Body */}
              <div className="isel-card-body">
                <h2 className="isel-card-title">{item.label}</h2>
              </div>

              {/* Arrow */}
              <div className="isel-card-arrow">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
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

