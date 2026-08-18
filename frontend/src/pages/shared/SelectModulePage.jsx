import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Activity, LogOut, Users } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import './SelectModulePage.css';

const SelectModulePage = () => {
    const navigate = useNavigate();
    const { user, logout } = useContext(AuthContext);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="select-module-root">
            <header className="select-module-header">
                <div className="select-module-brand">SINARMAS</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}>
                        Hi, {user?.nama_lengkap}
                    </span>
                    <button 
                        onClick={handleLogout}
                        style={{
                            background: 'none', border: '1.5px solid #e2e8f0', borderRadius: '6px',
                            padding: '0.4rem 0.8rem', fontSize: '0.75rem', fontWeight: 600,
                            color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem'
                        }}
                    >
                        <LogOut size={14} /> Keluar
                    </button>
                </div>
            </header>

            <main className="select-module-main">
                <h1 className="select-module-title">Pilih Modul Aplikasi</h1>
                <div className="select-module-grid">
                    <div className="select-module-card" onClick={() => navigate('/fittowork')}>
                        <div className="select-module-icon">
                            <Activity />
                        </div>
                        <h2>Modul Fit to Work</h2>
                        <p>Kelola data pekerja, vendor, dan pemeriksaan kesehatan kelayakan kerja.</p>
                    </div>

                    <div className="select-module-card" onClick={() => navigate('/inspeksi')}>
                        <div className="select-module-icon">
                            <ShieldCheck />
                        </div>
                        <h2>Modul Inspeksi</h2>
                        <p>Kelola lokasi, checklist alat keselamatan, temuan, dan tindakan perbaikan (maintenance).</p>
                    </div>

                    {user?.roles?.includes('superadmin') && (
                        <div className="select-module-card" onClick={() => navigate('/admin/users')}>
                            <div className="select-module-icon">
                                <Users />
                            </div>
                            <h2>Kelola Pengguna</h2>
                            <p>Manajemen hak akses, akun petugas, dan reset password (Superadmin).</p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default SelectModulePage;
