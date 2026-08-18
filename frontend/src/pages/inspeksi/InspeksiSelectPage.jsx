import { customFetch as fetch } from '../../api/fetchWrapper';
import { useNavigate } from 'react-router-dom';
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

  return (
    <div className="isel-root">
      {/* â”€â”€ Header â”€â”€ */}
      <header className="isel-header">
        <button className="isel-back-btn" onClick={() => navigate('/inspeksi')} id="back-to-menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Kembali</span>
        </button>
        <span className="isel-brand">SINARMAS</span>
      </header>

      {/* â”€â”€ Main â”€â”€ */}
      <main className="isel-main">
        <div className="isel-intro">
          <h1 className="isel-title">Pilih Jenis Inspeksi</h1>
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

