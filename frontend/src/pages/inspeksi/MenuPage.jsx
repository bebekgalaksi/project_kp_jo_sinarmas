import { customFetch as fetch } from '../../api/fetchWrapper';
import { useNavigate } from 'react-router-dom';
import './MenuPage.css';

const MENUS = [
  {
    id: '01',
    title: 'CHECKLIST',
    image: '/istockphoto-1256489977-612x612.jpg',
  },
  {
    id: '02',
    title: 'HASIL INSPEKSI',
    image: '/26ba8fb4.Foto.060925.png',
  },
  {
    id: '03',
    title: 'DATA LOKASI',
    image: '/lokasi-logo-red-map-location-icon-map-png-0.png',
  },
  {
    id: '04',
    title: 'MAINTENANCE',
    image: '/linear-icon-data-maintenance-computing-600nw-1118321501.webp',
  },
  {
    id: '05',
    title: 'KELOLA PENGGUNA',
    image: '/istockphoto-1256489977-612x612.jpg',
  },
];

export default function MenuPage() {
  const navigate = useNavigate();
  // Get user name and role stored in sessionStorage from login
  const userName = sessionStorage.getItem('userName') || 'Pengguna';
  const userRole = (sessionStorage.getItem('userRole') || 'Inspector').toLowerCase();

  const handleSignOut = () => {
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userRole');
    sessionStorage.removeItem('userId');
    navigate('/');
  };

  const allowedMenus = MENUS.filter(item => {
    if (item.id === '03') { // Data Lokasi (Supervisor, Inspektor)
      return userRole.includes('supervisor') || userRole.includes('inspector') || userRole.includes('inspektor');
    }
    if (item.id === '04') { // Maintenance (User, Inspektor)
      return userRole.includes('user') || userRole.includes('inspector') || userRole.includes('inspektor');
    }
    if (item.id === '05') { // Kelola Pengguna (Master only)
      return userRole === 'master';
    }
    return true; // Checklist & Hasil Inspeksi (Semua role)
  });

  return (
    <div className="menu-root">
      {/* â”€â”€ Header â”€â”€ */}
      <header className="menu-header">
        <span className="menu-brand">SINARMAS</span>
        <div className="menu-header-right">
          <span className="menu-user-email">{userName}</span>
          <button id="sign-out-btn" className="menu-signout-btn" onClick={handleSignOut}>
            SIGN OUT
          </button>
        </div>
      </header>

      {/* â”€â”€ Main â”€â”€ */}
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
                if (item.id === '01') navigate('/inspeksi');
                if (item.id === '02') navigate('/hasil-inspeksi');
                if (item.id === '03') navigate('/data-lokasi');
                if (item.id === '04') navigate('/maintenance');
                if (item.id === '05') navigate('/kelola-pengguna');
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

