import { useState, useEffect, useMemo, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { listRekap, getAllLookups, exportRekap, exportRekapKartu } from './api';
import { getUnfitReasons } from './unfitReasons';
import './RekapPage.css';

export default function RekapPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || '-';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const canSwitchModule = Boolean(user);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState('All');
  const [selectedPekerja, setSelectedPekerja] = useState(null);
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [total, setTotal] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Filter States
  const [searchName, setSearchName] = useState('');
  const [asalList, setAsalList] = useState([]);
  const [vendorList, setVendorList] = useState([]);
  const [karyawanList, setKaryawanList] = useState([]);

  // Pending filter (nilai yang dipilih di dropdown, belum diterapkan)
  const [pendingStatus, setPendingStatus] = useState('all'); // 'all', 'FIT', 'UNFIT', 'BELUM_DIPERIKSA'
  const [pendingAsal, setPendingAsal] = useState('all');
  const [pendingVendor, setPendingVendor] = useState('all');
  const [pendingKaryawan, setPendingKaryawan] = useState('all');

  // Applied filter (nilai yang benar-benar aktif memfilter data)
  const [appliedStatus, setAppliedStatus] = useState('all');
  const [appliedAsal, setAppliedAsal] = useState('all');
  const [appliedVendor, setAppliedVendor] = useState('all');
  const [appliedKaryawan, setAppliedKaryawan] = useState('all');
  const searchInputRef = useRef(null);

  // ── Penyebab UNFIT (modal detail) ──
  // Petakan baris Rekap ke bentuk form agar bisa memakai helper yang sama.
  // romberg_test dari backend bisa boolean -> dinormalkan dulu seperti tampilan.
  const rekapUnfitReasons = useMemo(() => {
    if (!selectedPekerja || selectedPekerja.status_kondisi !== 'UNFIT') return [];
    const rombergRaw = selectedPekerja.romberg_test;
    const rombergNormalized =
      rombergRaw !== null && rombergRaw !== undefined && rombergRaw !== ''
        ? (typeof rombergRaw === 'boolean' ? (rombergRaw ? 'Positif' : 'Negatif') : String(rombergRaw))
        : '';
    return getUnfitReasons({
      tekanan_darah: selectedPekerja.tekanan_darah ?? '',
      romberg_test: rombergNormalized,
      suhu: selectedPekerja.suhu ?? '',
      nadi: selectedPekerja.nadi ?? '',
      spo2: selectedPekerja.spo2 ?? '',
      penyakit_sekarang: selectedPekerja.penyakit_sekarang ?? '',
      riwayat_penyakit: selectedPekerja.riwayat_penyakit ?? ''
    });
  }, [selectedPekerja]);

  // Baris hanya ditandai jika memang penyebab DAN nilainya benar-benar ada
  // (data lama bisa null/kosong -> tampil '-' dan tidak perlu ditandai).
  const isRekapUnfitCause = (key, rawValue) =>
    rekapUnfitReasons.includes(key) &&
    rawValue !== null && rawValue !== undefined && String(rawValue).trim() !== '';

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. If currently in search box, pressing Esc clears search and blurs
      if (e.target === searchInputRef.current && e.key === 'Escape') {
        setSearchName('');
        searchInputRef.current?.blur();
        return;
      }

      // 2. Focus search box on '/' or 'Ctrl+K' / 'Cmd+K'
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !selectedPekerja) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // 3. Escape key handling
      if (e.key === 'Escape') {
        if (selectedPekerja) {
          setSelectedPekerja(null);
        } else if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
          navigate('/ftw');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPekerja, navigate]);

  // Debounce kotak pencarian sebelum dikirim ke server.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchName.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchName]);

  // Reset ke halaman 1 tiap kali filter terapan berubah.
  useEffect(() => { setPage(1); }, [appliedStatus, appliedAsal, appliedVendor, appliedKaryawan]);

  // Fetch rekap dari server sesuai halaman + filter terapan.
  useEffect(() => {
    setLoading(true);
    const params = { page, size };
    if (appliedStatus !== 'all' && appliedStatus !== 'BELUM_DIPERIKSA') {
      params.status_kondisi = appliedStatus;
    }
    if (appliedAsal !== 'all') params.asal_nama = appliedAsal;
    if (appliedVendor !== 'all') params.vendor_nama = appliedVendor;
    if (appliedKaryawan !== 'all') params.karyawan_tipe = appliedKaryawan;
    if (debouncedSearch) params.search = debouncedSearch;

    listRekap(params)
      .then(res => {
        setData(res.data);
        setTotal(res.total);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message || 'Gagal memuat rekap.');
        setLoading(false);
      });
  }, [page, size, debouncedSearch, appliedStatus, appliedAsal, appliedVendor, appliedKaryawan]);

  // Load lookup data untuk pilihan filter Asal / Vendor / Tipe Karyawan
  useEffect(() => {
    getAllLookups()
      .then((lookups) => {
        if (lookups) {
          setAsalList(lookups.asal || []);
          setVendorList(lookups.vendor || []);
          setKaryawanList(lookups.karyawan || []);
        }
      })
      .catch(() => { }); // lookup gagal tidak fatal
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

  // ── Filtered Data ──
  // Server sudah menerapkan semua filter (status/asal/vendor/karyawan/search).
  // Satu-satunya pengecualian: "BELUM_DIPERIKSA" bersifat client-only karena
  // berarti status_kondisi kosong, jadi difilter di sisi klien.
  const filteredData = useMemo(() => {
    if (appliedStatus === 'BELUM_DIPERIKSA') {
      return data.filter(curr => !(curr.status_kondisi || '').trim());
    }
    return data;
  }, [data, appliedStatus]);

  const fitCount = useMemo(() => filteredData.filter(d => (d.status_kondisi || '').toUpperCase() === 'FIT').length, [filteredData]);
  const unfitCount = useMemo(() => filteredData.filter(d => (d.status_kondisi || '').toUpperCase() === 'UNFIT').length, [filteredData]);
  const pendingCount = useMemo(() => filteredData.filter(d => !(d.status_kondisi || '').trim()).length, [filteredData]);

  const groupedData = useMemo(() => {
    const groups = {};
    filteredData.forEach(curr => {
      const dateStr = formatDate(curr.kesehatan_submitted_at || curr.submitted_at);
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(curr);
    });
    return groups;
  }, [filteredData]);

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
        if (parts.length !== 3) return new Date(0);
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
          <span>All</span>
          <span className="rekap-count">{total}</span>
        </button>
        {dates.map(date => (
          <button
            key={date}
            className={`rekap-date-btn ${selectedDate === date ? 'active' : ''}`}
            onClick={() => setSelectedDate(date)}
          >
            <span>{date}</span>
            <span className="rekap-count">{groupedData[date].length}</span>
          </button>
        ))}
      </div>
    );
  };

  // Asal pekerja menentukan filter mana yang relevan:
  //   "Vendor/Kontraktor" -> pekerja terkait vendor, jadi tampilkan filter Vendor
  //   "Karyawan SMART"    -> pekerja internal, jadi tampilkan filter Tipe Karyawan
  //   "Semua Asal"        -> tampilkan keduanya
  // Deteksi berbasis kata kunci "vendor" agar tidak bergantung pada ID/urutan data.
  const asalIsVendor = pendingAsal !== 'all' && /vendor|kontraktor/i.test(pendingAsal);
  const asalIsKaryawan = pendingAsal !== 'all' && !asalIsVendor;

  // Filter Vendor hanya muncul jika Asal = Vendor/Kontraktor atau Asal belum dipilih.
  // Filter Tipe Karyawan hanya muncul jika Asal = Karyawan atau Asal belum dipilih.
  const showVendorFilter = pendingAsal === 'all' || asalIsVendor;
  const showKaryawanFilter = pendingAsal === 'all' || asalIsKaryawan;

  const applyFilters = () => {
    setAppliedStatus(pendingStatus);
    setAppliedAsal(pendingAsal);
    // Buang nilai filter yang tidak relevan dengan Asal terpilih.
    setAppliedVendor(showVendorFilter ? pendingVendor : 'all');
    setAppliedKaryawan(showKaryawanFilter ? pendingKaryawan : 'all');
  };

  const hasAppliedFilter = searchName.trim() !== ''
    || appliedStatus !== 'all'
    || appliedAsal !== 'all'
    || appliedVendor !== 'all'
    || appliedKaryawan !== 'all';

  const resetFilters = () => {
    setSearchName('');
    setPendingStatus('all');
    setPendingAsal('all');
    setPendingVendor('all');
    setPendingKaryawan('all');
    setAppliedStatus('all');
    setAppliedAsal('all');
    setAppliedVendor('all');
    setAppliedKaryawan('all');
    setSelectedDate('All');
  };

  const [exportLoading, setExportLoading] = useState(false);
  const [exportKartuLoading, setExportKartuLoading] = useState(false);
  const [exportError, setExportError] = useState(null);

  // Ubah label tanggal sidebar (mis. "22 September 2026") menjadi YYYY-MM-DD
  // agar bisa dipakai sebagai filter tanggal export.
  const sidebarDateToISO = (label) => {
    if (!label || label === 'All' || label === 'Belum Diperiksa') return null;
    const parts = label.split(' ');
    if (parts.length !== 3) return null;
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const day = parseInt(parts[0], 10);
    const month = months.indexOf(parts[1]);
    const year = parseInt(parts[2], 10);
    if (isNaN(day) || month < 0 || isNaN(year)) return null;
    const pad = (n) => String(n).padStart(2, '0');
    return `${year}-${pad(month + 1)}-${pad(day)}`;
  };

  // Bangun parameter export dari filter terapan (dipakai kedua tombol export).
  // Export selalu seluruh data sesuai filter; page/size tidak dikirim.
  // Bila pengguna memilih tanggal tertentu di sidebar, tanggal itu ikut
  // menjadi filter export (tanggal_dari = tanggal_sampai = hari tsb).
  const buildExportParams = () => {
    const isoDate = sidebarDateToISO(selectedDate);
    return {
      status_kondisi: appliedStatus,
      asal_nama: appliedAsal,
      vendor_nama: appliedVendor,
      karyawan_tipe: appliedKaryawan,
      tanggal_dari: isoDate || undefined,
      tanggal_sampai: isoDate || undefined,
      search: debouncedSearch || undefined,
    };
  };

  const handleExport = async () => {
    setExportLoading(true);
    setExportError(null);
    try {
      await exportRekap(buildExportParams());
    } catch (e) {
      setExportError(e.message || 'Gagal export.');
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportKartu = async () => {
    setExportKartuLoading(true);
    setExportError(null);
    try {
      await exportRekapKartu(buildExportParams());
    } catch (e) {
      setExportError(e.message || 'Gagal export.');
    } finally {
      setExportKartuLoading(false);
    }
  };

  // Nilai turunan pagination.
  const totalPages = Math.max(1, Math.ceil(total / size));
  const rangeStart = total === 0 ? 0 : (page - 1) * size + 1;
  const rangeEnd = Math.min(page * size, total);

  const renderContent = () => {
    const isFiltered = hasAppliedFilter;
    const displayDates = selectedDate === 'All' ? dates : (dates.includes(selectedDate) ? [selectedDate] : []);

    if (displayDates.length === 0) {
      return (
        <div className="rekap-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="rekap-empty-icon">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#334155', marginBottom: '0.35rem' }}>
            {isFiltered ? 'Tidak ada data pekerja yang cocok dengan filter.' : 'Belum ada data pekerja.'}
          </div>
          {isFiltered && (
            <button
              type="button"
              className="rekap-reset-btn"
              onClick={resetFilters}
            >
              Reset Filter
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="rekap-content">
        {displayDates.map(date => (
          <div key={date} className="rekap-date-section">
            <h2 className="rekap-date-header">
              <span>{date}</span>
              <span className="rekap-count-header">{groupedData[date].length}</span>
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
                      <div className="rekap-name-status" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          {pekerja.nama_pekerja}
                        </span>
                        {pekerja.status_kondisi === 'FIT' && (
                          <span className="dk-badge-status fit">FIT</span>
                        )}
                        {pekerja.status_kondisi === 'UNFIT' && (
                          <span className="dk-badge-status unfit">UNFIT</span>
                        )}
                        {!pekerja.status_kondisi && (
                          <span className="dk-badge-count pending" style={{ fontSize: '0.68rem', padding: '0.12rem 0.5rem' }}>
                            Belum Diperiksa
                          </span>
                        )}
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
        {total > 0 && (
          <div className="rekap-pagination">
            <span className="rekap-pagination-info">
              Menampilkan {rangeStart}–{rangeEnd} dari {total} data
            </span>
            <div className="rekap-pagination-controls">
              <button
                type="button"
                className="rekap-page-btn"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Sebelumnya
              </button>
              <span className="rekap-page-indicator">Halaman {page} dari {totalPages}</span>
              <button
                type="button"
                className="rekap-page-btn"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rekap-page">
      {/* Header */}
      <header className="app-header">
        <div className="app-header-container">
          <div className="app-header-brand-wrap">
            <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="header-brand-logo" />
          </div>
          <div className="app-header-right">
            <div className="app-header-user">
              <span className="app-header-avatar">{userName.charAt(0).toUpperCase()}</span>
              <span className="app-header-username">{userName}</span>
            </div>
            {canSwitchModule && (
              <button
                id="switch-module-btn"
                className="app-btn-switch-module"
                onClick={() => navigate('/select-module')}
                title="Pindah atau ganti modul aplikasi"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 3 21 3 21 8"></polyline>
                  <line x1="4" y1="20" x2="21" y2="3"></line>
                  <polyline points="21 16 21 21 16 21"></polyline>
                  <line x1="15" y1="15" x2="21" y2="21"></line>
                  <line x1="4" y1="4" x2="9" y2="9"></line>
                </svg>
                <span>Ganti Modul</span>
              </button>
            )}
            <button id="sign-out-btn" className="app-btn-signout" onClick={handleSignOut} title="Keluar dari akun">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="rekap-main">
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate('/ftw')} title="Kembali ke Dashboard Fit to Work">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              <span>Kembali</span>
            </button>
            <div className="app-subpage-divider"></div>
            <div>
              <span className="app-subpage-breadcrumb">Fit to Work</span>
              <h1 className="rekap-page-title" style={{ margin: 0 }}>Rekap Kondisi Pekerja</h1>
            </div>
          </div>

          <div className="app-subpage-actions">
            <button
              id="export-rekap-btn"
              className="dp-import-btn"
              onClick={handleExport}
              disabled={exportLoading}
              title="Export data rekap kondisi pekerja ke file Excel"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              {exportLoading ? 'Mengekspor...' : 'Export Excel'}
            </button>
            <button
              id="export-kartu-btn"
              className="dp-import-btn"
              onClick={handleExportKartu}
              disabled={exportKartuLoading}
              title="Export data kesehatan pekerja dalam bentuk kartu (Excel)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="M5 17c0-1.7 1.8-3 4-3s4 1.3 4 3" />
                <line x1="15" y1="9" x2="19" y2="9" />
                <line x1="15" y1="13" x2="19" y2="13" />
              </svg>
              {exportKartuLoading ? 'Mengekspor...' : 'Export Kartu'}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="rekap-stats">
          <div className="rekap-stat-card orange">
            <span className="rekap-stat-label">TOTAL DATA REKAP</span>
            <span className="rekap-stat-value">{total}</span>
          </div>
          <div className="rekap-stat-card green">
            <span className="rekap-stat-label">KONDISI FIT</span>
            <span className="rekap-stat-value">{fitCount}</span>
          </div>
          <div className="rekap-stat-card red">
            <span className="rekap-stat-label">KONDISI UNFIT</span>
            <span className="rekap-stat-value">{unfitCount}</span>
          </div>
          <div className="rekap-stat-card amber">
            <span className="rekap-stat-label">BELUM DIPERIKSA</span>
            <span className="rekap-stat-value">{pendingCount}</span>
          </div>
        </div>

        {/* Toolbar Filter & Search */}
        <div className="rekap-toolbar">
          <div className="rekap-filter-select-wrap">
            <select
              className="rekap-filter-select"
              value={pendingStatus}
              onChange={(e) => setPendingStatus(e.target.value)}
              title="Filter status Fit / Unfit"
            >
              <option value="all">Semua Status (Fit & Unfit)</option>
              <option value="FIT">FIT</option>
              <option value="UNFIT">UNFIT</option>
              <option value="BELUM_DIPERIKSA">Belum Diperiksa</option>
            </select>
          </div>

          <div className="rekap-filter-select-wrap">
            <select
              className="rekap-filter-select"
              value={pendingAsal}
              onChange={(e) => {
                const value = e.target.value;
                setPendingAsal(value);
                // Saat Asal berubah, bersihkan filter yang jadi tidak relevan
                // supaya nilai tersembunyi tidak ikut ter-apply.
                const isVendor = value !== 'all' && /vendor|kontraktor/i.test(value);
                const isKaryawan = value !== 'all' && !isVendor;
                if (value === 'all') {
                  setPendingVendor('all');
                  setPendingKaryawan('all');
                } else if (isVendor) {
                  setPendingKaryawan('all');
                } else if (isKaryawan) {
                  setPendingVendor('all');
                }
              }}
              title="Filter asal pekerja"
            >
              <option value="all">Semua Asal</option>
              {asalList.map(a => (
                <option key={a.asal_id} value={a.nama_asal}>{a.nama_asal}</option>
              ))}
            </select>
          </div>

          {showVendorFilter && (
            <div className="rekap-filter-select-wrap">
              <select
                className="rekap-filter-select"
                value={pendingVendor}
                onChange={(e) => setPendingVendor(e.target.value)}
                title="Filter vendor"
              >
                <option value="all">Semua Vendor</option>
                {vendorList.map(v => (
                  <option key={v.vendor_id} value={v.nama_vendor}>{v.nama_vendor}</option>
                ))}
              </select>
            </div>
          )}

          {showKaryawanFilter && (
            <div className="rekap-filter-select-wrap">
              <select
                className="rekap-filter-select"
                value={pendingKaryawan}
                onChange={(e) => setPendingKaryawan(e.target.value)}
                title="Filter tipe karyawan"
              >
                <option value="all">Semua Tipe Karyawan</option>
                {karyawanList.map(k => (
                  <option key={k.karyawan_id} value={k.tipe_karyawan}>{k.tipe_karyawan}</option>
                ))}
              </select>
            </div>
          )}

          <button type="button" className="rekap-apply-btn" onClick={applyFilters}>
            Terapkan Filter
          </button>

          {hasAppliedFilter && (
            <button type="button" className="rekap-reset-toolbar-btn" onClick={resetFilters}>
              Reset
            </button>
          )}

          {exportError && (
            <span className="rekap-export-error">{exportError}</span>
          )}

          <div className="rekap-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="rekap-search-input"
              placeholder="Cari nama pekerja... (Tekan '/' untuk fokus)"
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
            />
            {searchName && (
              <button
                type="button"
                className="rekap-search-clear-btn"
                onClick={() => setSearchName('')}
                title="Hapus pencarian"
              >
                ✕
              </button>
            )}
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
        <div className="rekap-modal-overlay">
          <div className="rekap-modal" onClick={e => e.stopPropagation()}>
            <div className="rekap-modal-header">
              <h2>Detail Pekerja & Kesehatan</h2>
              <button className="rekap-modal-close" onClick={() => setSelectedPekerja(null)} title="Tutup">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="rekap-modal-body">
              <div className="rekap-detail-group">
                <h3>Data Pekerja</h3>
                <p><strong>Nama:</strong> {selectedPekerja.nama_pekerja || '-'}</p>
                <p><strong>Jenis Pekerjaan:</strong> {selectedPekerja.jenis_pekerjaan || '-'}</p>
                <p><strong>Nama Pekerjaan:</strong> {selectedPekerja.nama_pekerjaan || '-'}</p>
                <p><strong>Area Kerja:</strong> {selectedPekerja.area_kerja || '-'}</p>
                <p><strong>Asal:</strong> {selectedPekerja.asal_nama || '-'}</p>
                <p><strong>Vendor:</strong> {selectedPekerja.vendor_nama || '-'}</p>
                <p><strong>Karyawan:</strong> {selectedPekerja.karyawan_tipe || '-'}</p>
                <p><strong>Safety (EHFS):</strong> {selectedPekerja.nama_safety || '-'}</p>
                <p><strong>Safety Vendor:</strong> {selectedPekerja.nama_safety_vendor || '-'}</p>
              </div>

              <div className="rekap-detail-group">
                <h3>Data Kesehatan</h3>
                <p><strong>Tanggal Diperiksa:</strong> {selectedPekerja.kesehatan_submitted_at ? new Date(selectedPekerja.kesehatan_submitted_at).toLocaleString('id-ID') : 'Belum Diperiksa'}</p>
                <p style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <strong>Status Kondisi:</strong>
                  {selectedPekerja.status_kondisi === 'FIT' ? (
                    <span className="dk-badge-status fit">FIT</span>
                  ) : selectedPekerja.status_kondisi === 'UNFIT' ? (
                    <span className="dk-badge-status unfit">UNFIT</span>
                  ) : (
                    <span className="dk-badge-count pending" style={{ fontSize: '0.68rem', padding: '0.12rem 0.5rem' }}>Belum Diperiksa</span>
                  )}
                </p>
                <p className={isRekapUnfitCause('tekanan_darah', selectedPekerja.tekanan_darah) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Tekanan Darah:</strong> {selectedPekerja.tekanan_darah || '-'}
                  {isRekapUnfitCause('tekanan_darah', selectedPekerja.tekanan_darah) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('suhu', selectedPekerja.suhu) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Suhu:</strong> {selectedPekerja.suhu ? `${selectedPekerja.suhu} °C` : '-'}
                  {isRekapUnfitCause('suhu', selectedPekerja.suhu) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('nadi', selectedPekerja.nadi) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Nadi:</strong> {selectedPekerja.nadi ? `${selectedPekerja.nadi} x/menit` : '-'}
                  {isRekapUnfitCause('nadi', selectedPekerja.nadi) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('spo2', selectedPekerja.spo2) ? 'rekap-detail-unfit' : undefined}>
                  <strong>SpO2:</strong> {selectedPekerja.spo2 ? `${selectedPekerja.spo2} %` : '-'}
                  {isRekapUnfitCause('spo2', selectedPekerja.spo2) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('romberg_test', selectedPekerja.romberg_test) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Romberg Test:</strong> {selectedPekerja.romberg_test !== null && selectedPekerja.romberg_test !== undefined && selectedPekerja.romberg_test !== '' ? (typeof selectedPekerja.romberg_test === 'boolean' ? (selectedPekerja.romberg_test ? 'Positif' : 'Negatif') : String(selectedPekerja.romberg_test)) : '-'}
                  {isRekapUnfitCause('romberg_test', selectedPekerja.romberg_test) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('penyakit_sekarang', selectedPekerja.penyakit_sekarang) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Penyakit Sekarang:</strong> {selectedPekerja.penyakit_sekarang || '-'}
                  {isRekapUnfitCause('penyakit_sekarang', selectedPekerja.penyakit_sekarang) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p className={isRekapUnfitCause('riwayat_penyakit', selectedPekerja.riwayat_penyakit) ? 'rekap-detail-unfit' : undefined}>
                  <strong>Riwayat Penyakit:</strong> {selectedPekerja.riwayat_penyakit || '-'}
                  {isRekapUnfitCause('riwayat_penyakit', selectedPekerja.riwayat_penyakit) && <span className="rekap-unfit-tag">penyebab unfit</span>}
                </p>
                <p><strong>Petugas Medis:</strong> {selectedPekerja.petugas_medis || '-'}</p>
                <p><strong>Status Dilengkapi:</strong> {selectedPekerja.status_dilengkapi ? 'Ya' : 'Tidak'}</p>
              </div>
            </div>
            <div style={{ padding: '0.9rem 1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', background: '#f8fafc', borderRadius: '0 0 12px 12px' }}>
              <button
                type="button"
                className="dp-btn-cancel"
                onClick={() => setSelectedPekerja(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
