import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import './SelectModulePage.css';

const ALL_MODULES = [
  {
    id: 'fittowork',
    title: 'FIT TO WORK',
    image: `${import.meta.env.BASE_URL}ftw_ppkklogo.svg`,
    path: '/fittowork',
    modules: ['fittowork'],
  },
  {
    id: 'panduan',
    title: 'PANDUAN',
    image: `${import.meta.env.BASE_URL}panduan.svg`,
    path: '/fittowork/panduan',
    modules: ['fittowork'],
  },
  {
    id: 'akun',
    title: 'PROFIL AKUN',
    image: `${import.meta.env.BASE_URL}account.svg`,
    path: '/akun',
    modules: ['fittowork'],
  },
  {
    id: 'kelola-pengguna',
    title: 'KELOLA PENGGUNA',
    image: `${import.meta.env.BASE_URL}users.svg`,
    path: '/admin/users',
    modules: ['superadmin'],
  },
];

const SelectModulePage = () => {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || 'Pengguna';
  const roles = user?.roles || [];
  const userModules = user?.modules || [];
  const isSuperadmin = roles.includes('superadmin');

  const visibleModules = ALL_MODULES.filter((item) => {
    if (item.modules.includes('superadmin')) {
      return isSuperadmin;
    }
    return isSuperadmin || item.modules.some((mod) => userModules.includes(mod));
  });

  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === '1' && visibleModules[0]) navigate(visibleModules[0].path);
      if (e.key === '2' && visibleModules[1]) navigate(visibleModules[1].path);
      if (e.key === '3' && visibleModules[2]) navigate(visibleModules[2].path);
      if (e.key === '4' && visibleModules[3]) navigate(visibleModules[3].path);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visibleModules, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="select-module-root">
      {/* ── Unified Navigation Header ── */}
      <Navbar activeModule="" showTabs={false} />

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
