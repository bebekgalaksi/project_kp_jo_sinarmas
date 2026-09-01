import { useState, useEffect, useMemo, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { listRekap } from './api';
import './RekapPage.css';

export default function RekapPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || '-';
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState('All');
  const [selectedPekerja, setSelectedPekerja] = useState(null);

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedPekerja(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPekerja]);

  useEffect(() => {
    listRekap()
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message || 'Gagal memuat rekap.');
        setLoading(false);
      });
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return 'Belum Diperiksa';
    const dateObj = new Date(dateString);
    if (isNaN(dateObj.getTime())) return 'Tanggal Tidak Valid';
    
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const day = dateObj.getDate();
    const month = months[dateObj.getMonth()];
    const year = dateObj.getFullYear();
    
    return `${day} ${month} ${year}`;
  };

  const groupedData = useMemo(() => {
    const groups = {};
    data.forEach(curr => {
      const dateStr = formatDate(curr.kesehatan_submitted_at || curr.submitted_at);
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(curr);
    });
    return groups;
  }, [data]);

  const dates = useMemo(() => {
    return Object.keys(groupedData).sort((a, b) => {
      if (a === 'Belum Diperiksa') return 1;
      if (b === 'Belum Diperiksa') return -1;
      
      const parseDate = (str) => {
          const parts = str.split(' ');
          const months = [
            'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
          ];
          if(parts.length !== 3) return new Date(0);
          const day = parseInt(parts[0], 10);
          const month = months.indexOf(parts[1]);
          const year = parseInt(parts[2], 10);
          return new Date(year, month, day);
      };
      
      return parseDate(b).getTime() - parseDate(a).getTime();
    });
  }, [groupedData]);

  const getStatusColor = (status) => {
    if (status === 'FIT') return 'black';
    return 'red';
  };

  const renderSidebar = () => {
    return (
      <div className="rekap-sidebar">
        <button 
          className={`rekap-date-btn ${selectedDate === 'All' ? 'active' : ''}`}
          onClick={() => setSelectedDate('All')}
        >
          All
        </button>
        {dates.map(date => (
          <button 
            key={date} 
            className={`rekap-date-btn ${selectedDate === date ? 'active' : ''}`}
            onClick={() => setSelectedDate(date)}
          >
            {date} <span className="rekap-count">{groupedData[date].length}</span>
          </button>
        ))}
      </div>
    );
  };

  const renderContent = () => {
    const displayDates = selectedDate === 'All' ? dates : [selectedDate];

    if (displayDates.length === 0) {
        return <div className="rekap-empty">Belum ada data pekerja.</div>;
    }

    return (
      <div className="rekap-content">
        {displayDates.map(date => (
          <div key={date} className="rekap-date-section">
            <h2 className="rekap-date-header">
              {date} <span className="rekap-count-header">{groupedData[date].length}</span>
            </h2>
            <div className="rekap-list">
              {groupedData[date].map((pekerja, pIdx) => {
                  const isFit = pekerja.status_kondisi === 'FIT';
                  const isUnfit = pekerja.status_kondisi && !isFit;
                  const itemKey = pekerja.kesehatan_id ? `kes-${pekerja.kesehatan_id}` : `pek-${pekerja.pekerja_id}-${pIdx}`;
                  
                  return (
                    <div 
                      key={itemKey} 
                      className="rekap-card clickable-card"
                      onClick={() => setSelectedPekerja(pekerja)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPekerja(pekerja);
                        }
                      }}
                    >
                      <div className="rekap-info-left">
                        <div className="rekap-name-status" style={{ color: getStatusColor(pekerja.status_kondisi) }}>
                          {isUnfit && <span style={{fontWeight: 'bold'}}>! </span>}
                          <span style={{ fontWeight: isUnfit ? 'bold' : 'normal' }}>
                            {pekerja.nama_pekerja} {pekerja.status_kondisi ? `(${pekerja.status_kondisi})` : '(Belum Diperiksa)'}
                          </span>
                        </div>
                        <div className="rekap-area">
                          {pekerja.area_kerja || 'All'} {pekerja.nama_pekerjaan ? `(${pekerja.nama_pekerjaan})` : ''}
                        </div>
                      </div>
                      <div className="rekap-info-right" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem' }}>
                        <span className="rekap-vendor">
                            {pekerja.vendor_nama || pekerja.karyawan_tipe || pekerja.asal_nama || '-'}
                        </span>
                        {pekerja.kesehatan_submitted_at && (
                          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                            🕒 {new Date(pekerja.kesehatan_submitted_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="rekap-page">
      {/* Header */}
      <header className="rekap-top-header">
         <span className="rekap-brand">SINARMAS</span>
         <div className="rekap-header-right">
           <span className="rekap-user-name">{userName}</span>
           <button className="rekap-signout-btn" onClick={handleSignOut}>SIGN OUT</button>
         </div>
      </header>

      <main className="rekap-main">
        <div className="rekap-page-header">
          <div>
            <button className="rekap-back-btn" onClick={() => navigate('/fittowork')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Kembali
            </button>
            <h1 className="rekap-page-title">Rekap Kondisi Pekerja</h1>
          </div>
        </div>
        
        {loading ? (
          <div className="rekap-loading">Memuat rekap data...</div>
        ) : error ? (
          <div className="rekap-error">{error}</div>
        ) : (
          <div className="rekap-layout">
            {renderSidebar()}
            {renderContent()}
          </div>
        )}
      </main>

      {/* Modal Detail Pekerja */}
      {selectedPekerja && (
        <div className="rekap-modal-overlay" onClick={() => setSelectedPekerja(null)}>
          <div className="rekap-modal" onClick={e => e.stopPropagation()}>
            <div className="rekap-modal-header">
              <h2>Detail Pekerja & Kesehatan</h2>
              <button className="rekap-modal-close" onClick={() => setSelectedPekerja(null)}>&times;</button>
            </div>
            <div className="rekap-modal-body">
              <div className="rekap-detail-group">
                <h3>Data Pekerja</h3>
                <p><strong>Nama:</strong> {selectedPekerja.nama_pekerja || '-'}</p>
                <p><strong>Area Kerja:</strong> {selectedPekerja.area_kerja || '-'}</p>
                <p><strong>Nama Pekerjaan:</strong> {selectedPekerja.nama_pekerjaan || '-'}</p>
                <p><strong>Asal:</strong> {selectedPekerja.asal_nama || '-'}</p>
                <p><strong>Vendor:</strong> {selectedPekerja.vendor_nama || '-'}</p>
                <p><strong>Karyawan:</strong> {selectedPekerja.karyawan_tipe || '-'}</p>
              </div>

              <div className="rekap-detail-group">
                <h3>Data Kesehatan</h3>
                <p><strong>Tanggal Diperiksa:</strong> {selectedPekerja.kesehatan_submitted_at ? new Date(selectedPekerja.kesehatan_submitted_at).toLocaleString('id-ID') : 'Belum Diperiksa'}</p>
                <p><strong>Status Kondisi:</strong> {selectedPekerja.status_kondisi || '-'}</p>
                <p><strong>Tekanan Darah:</strong> {selectedPekerja.tekanan_darah || '-'}</p>
                <p><strong>Suhu:</strong> {selectedPekerja.suhu ? `${selectedPekerja.suhu} °C` : '-'}</p>
                <p><strong>Nadi:</strong> {selectedPekerja.nadi ? `${selectedPekerja.nadi} x/menit` : '-'}</p>
                <p><strong>SpO2:</strong> {selectedPekerja.spo2 ? `${selectedPekerja.spo2} %` : '-'}</p>
                <p><strong>Romberg Test:</strong> {selectedPekerja.romberg_test || '-'}</p>
                <p><strong>Penyakit Sekarang:</strong> {selectedPekerja.penyakit_sekarang || '-'}</p>
                <p><strong>Riwayat Penyakit:</strong> {selectedPekerja.riwayat_penyakit || '-'}</p>
                <p><strong>Petugas Medis:</strong> {selectedPekerja.petugas_medis || '-'}</p>
                <p><strong>Status Dilengkapi:</strong> {selectedPekerja.status_dilengkapi ? 'Ya' : 'Tidak'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
