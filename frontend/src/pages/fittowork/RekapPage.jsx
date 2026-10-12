import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { listRekap, getAllLookups, getRekapDates, exportRekap, exportRekapKartu } from './api';
import { getUnfitReasons } from './unfitReasons';
import './RekapPage.css';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

/* ─── Date Formatter (DD/MM/YYYY) ────────────────────── */
const formatDateId = (val) => {
  if (!val) return '—';
  const clean = String(val).split('T')[0].trim();
  const parts = clean.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const [y, m, d] = parts;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  return clean;
};

/* ─── ISO (YYYY-MM-DD) -> Label tanggal Indonesia ────── */
const isoToLabel = (iso) => {
  if (!iso || iso === 'All') return 'All';
  const [y, m, d] = iso.split('-');
  const monthIdx = parseInt(m, 10) - 1;
  if (!y || isNaN(monthIdx) || !MONTHS[monthIdx]) return iso;
  return `${parseInt(d, 10)} ${MONTHS[monthIdx]} ${y}`;
};

export default function RekapPage() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState('All'); // 'All' atau 'YYYY-MM-DD'
  const [selectedPekerja, setSelectedPekerja] = useState(null);
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [total, setTotal] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Filter States (nilai kontrol di toolbar)
  const [searchName, setSearchName] = useState('');
  const [asalList, setAsalList] = useState([]);
  const [vendorList, setVendorList] = useState([]);
  const [karyawanList, setKaryawanList] = useState([]);

  // Filter yang aktif memfilter data (auto-apply dengan debounce).
  const [filters, setFilters] = useState({ status: 'all', asal: 'all', vendor: 'all', karyawan: 'all' });
  const [debouncedFilters, setDebouncedFilters] = useState({ status: 'all', asal: 'all', vendor: 'all', karyawan: 'all' });

  // Daftar tanggal dari SELURUH dataset (bukan hanya halaman aktif).
  const [dateOptions, setDateOptions] = useState([]);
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

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. If currently in search box with query, pressing Esc clears search and blurs
      if (e.target === searchInputRef.current && e.key === 'Escape') {
        if (searchName) {
          setSearchName('');
          searchInputRef.current?.blur();
          return;
        }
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
        } else {
          navigate('/fittowork');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPekerja, searchName, navigate]);

  // Debounce kotak pencarian sebelum dikirim ke server.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchName.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchName]);

  // Auto-apply filter (debounce 400ms) — menggantikan tombol "Terapkan Filter".
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedFilters(filters);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [filters]);

  // Reset ke halaman 1 tiap kali tanggal berubah.
  useEffect(() => { setPage(1); }, [selectedDate]);

  // Fetch rekap dari server sesuai halaman + filter terapan + tanggal terpilih.
  useEffect(() => {
    setLoading(true);
    const params = { page, size };
    if (debouncedFilters.status !== 'all' && debouncedFilters.status !== 'BELUM_DIPERIKSA') {
      params.status_kondisi = debouncedFilters.status;
    }
    if (debouncedFilters.asal !== 'all') params.asal_nama = debouncedFilters.asal;
    if (debouncedFilters.vendor !== 'all') params.vendor_nama = debouncedFilters.vendor;
    if (debouncedFilters.karyawan !== 'all') params.karyawan_tipe = debouncedFilters.karyawan;
    if (debouncedSearch) params.search = debouncedSearch;
    // Filter tanggal sidebar memengaruhi daftar yang terlihat (bukan hanya export).
    if (selectedDate !== 'All') {
      params.tanggal_dari = selectedDate;
      params.tanggal_sampai = selectedDate;
    }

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
  }, [page, size, debouncedSearch, debouncedFilters, selectedDate]);

  // Daftar tanggal sidebar dari seluruh dataset (mengikuti filter aktif).
  useEffect(() => {
    const params = {};
    if (debouncedFilters.status !== 'all') params.status_kondisi = debouncedFilters.status;
    if (debouncedFilters.asal !== 'all') params.asal_nama = debouncedFilters.asal;
    if (debouncedFilters.vendor !== 'all') params.vendor_nama = debouncedFilters.vendor;
    if (debouncedFilters.karyawan !== 'all') params.karyawan_tipe = debouncedFilters.karyawan;
    if (debouncedSearch) params.search = debouncedSearch;

    getRekapDates(params)
      .then(list => setDateOptions(Array.isArray(list) ? list : []))
      .catch(() => { }); // daftar tanggal gagal tidak fatal
  }, [debouncedFilters, debouncedSearch]);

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

    const day = dateObj.getDate();
    const month = MONTHS[dateObj.getMonth()];
    const year = dateObj.getFullYear();

    return `${day} ${month} ${year}`;
  };

  // ── Filtered Data ──
  // Server sudah menerapkan semua filter (status/asal/vendor/karyawan/search/tanggal).
  // Satu-satunya pengecualian: "BELUM_DIPERIKSA" bersifat client-only karena
  // berarti status_kondisi kosong, jadi difilter di sisi klien.
  const filteredData = useMemo(() => {
    if (debouncedFilters.status === 'BELUM_DIPERIKSA') {
      return data.filter(curr => !(curr.status_kondisi || '').trim());
    }
    return data;
  }, [data, debouncedFilters.status]);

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

  // Urutan label tanggal dari data halaman aktif (untuk konten).
  const dates = useMemo(() => {
    return Object.keys(groupedData).sort((a, b) => {
      if (a === 'Belum Diperiksa') return 1;
      if (b === 'Belum Diperiksa') return -1;

      const parseDate = (str) => {
        const parts = str.split(' ');
        if (parts.length !== 3) return new Date(0);
        const day = parseInt(parts[0], 10);
        const month = MONTHS.indexOf(parts[1]);
        const year = parseInt(parts[2], 10);
        return new Date(year, month, day);
      };

      return parseDate(b).getTime() - parseDate(a).getTime();
    });
  }, [groupedData]);

  // Jumlah total seluruh tanggal (semua filter aktif kecuali tanggal).
  const allDatesCount = useMemo(
    () => dateOptions.reduce((sum, d) => sum + (d.total || 0), 0),
    [dateOptions]
  );

  // Peta label tanggal -> total seluruh dataset (sumber yang sama dengan sidebar),
  // supaya angka pada header seksi konten selalu identik dengan angka di sidebar.
  const labelCountMap = useMemo(() => {
    const map = {};
    dateOptions.forEach(d => { map[isoToLabel(d.tanggal)] = d.total || 0; });
    return map;
  }, [dateOptions]);

  const renderSidebar = () => {
    return (
      <div className="rekap-sidebar">
        <button
          className={`rekap-date-btn ${selectedDate === 'All' ? 'active' : ''}`}
          onClick={() => setSelectedDate('All')}
        >
          <span>All</span>
          <span className="rekap-count">{allDatesCount}</span>
        </button>
        {dateOptions.map(d => (
          <button
            key={d.tanggal}
            className={`rekap-date-btn ${selectedDate === d.tanggal ? 'active' : ''}`}
            onClick={() => setSelectedDate(d.tanggal)}
          >
            <span>{isoToLabel(d.tanggal)}</span>
            <span className="rekap-count">{d.total}</span>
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
  const asalIsVendor = filters.asal !== 'all' && /vendor|kontraktor/i.test(filters.asal);
  const asalIsKaryawan = filters.asal !== 'all' && !asalIsVendor;

  // Filter Vendor hanya muncul jika Asal = Vendor/Kontraktor atau Asal belum dipilih.
  // Filter Tipe Karyawan hanya muncul jika Asal = Karyawan atau Asal belum dipilih.
  const showVendorFilter = filters.asal === 'all' || asalIsVendor;
  const showKaryawanFilter = filters.asal === 'all' || asalIsKaryawan;

  const hasAppliedFilter = searchName.trim() !== ''
    || filters.status !== 'all'
    || filters.asal !== 'all'
    || filters.vendor !== 'all'
    || filters.karyawan !== 'all';

  const resetFilters = () => {
    setSearchName('');
    setFilters({ status: 'all', asal: 'all', vendor: 'all', karyawan: 'all' });
    setSelectedDate('All');
  };

  const [exportLoading, setExportLoading] = useState(false);
  const [exportKartuLoading, setExportKartuLoading] = useState(false);
  const [exportError, setExportError] = useState(null);

  // Bangun parameter export dari filter terapan (dipakai kedua tombol export).
  // Export selalu seluruh data sesuai filter; page/size tidak dikirim.
  // Bila pengguna memilih tanggal tertentu di sidebar, tanggal itu ikut
  // menjadi filter export (tanggal_dari = tanggal_sampai = hari tsb).
  const buildExportParams = () => {
    const isoDate = selectedDate !== 'All' ? selectedDate : null;
    return {
      status_kondisi: debouncedFilters.status,
      asal_nama: debouncedFilters.asal,
      vendor_nama: debouncedFilters.vendor,
      karyawan_tipe: debouncedFilters.karyawan,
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

  // Bagian yang ditampilkan: semua tanggal (All) atau satu tanggal terpilih.
  // `count` = total seluruh dataset untuk tanggal tsb (sama dengan sidebar),
  // bukan jumlah kartu pada halaman aktif, agar kedua angka tidak bertentangan.
  const sections = useMemo(() => {
    if (selectedDate === 'All') {
      return dates.map(label => ({
        label,
        count: labelCountMap[label] ?? (groupedData[label] || []).length,
        items: groupedData[label] || [],
      }));
    }
    const label = isoToLabel(selectedDate);
    return [{ label, count: labelCountMap[label] ?? filteredData.length, items: filteredData }];
  }, [selectedDate, dates, groupedData, filteredData, labelCountMap]);

  const renderContent = () => {
    const isFiltered = hasAppliedFilter;
    const hasAny = sections.some(s => s.items.length > 0);

    if (!hasAny) {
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
        {sections.map(section => (
          <div key={section.label} className="rekap-date-section">
            <h2 className="rekap-date-header">
              <span>{section.label}</span>
              <span className="rekap-count-header">{section.count}</span>
            </h2>
            <div className="rekap-list">
              {section.items.map((pekerja, pIdx) => {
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
      {/* ── Unified Navigation Header ── */}
      <Navbar activeModule="Fit to Work" />

      <main className="rekap-main">
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate('/fittowork')} title="Kembali ke Dashboard Fit to Work (Tekan ESC)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              <span>Kembali</span>
              <kbd style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', color: '#64748b', marginLeft: '0.2rem', fontWeight: 600 }}>ESC</kbd>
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
              className="rekap-export-btn"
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
              className="rekap-export-btn"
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

        {/* Toolbar Filter & Search — pencarian di posisi pertama (kiri) */}
        <div className="rekap-toolbar">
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

          <div className="rekap-filter-select-wrap">
            <select
              className="rekap-filter-select"
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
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
              value={filters.asal}
              onChange={(e) => {
                const value = e.target.value;
                // Saat Asal berubah, bersihkan filter yang jadi tidak relevan
                // supaya nilai tersembunyi tidak ikut ter-apply.
                const isVendor = value !== 'all' && /vendor|kontraktor/i.test(value);
                const isKaryawan = value !== 'all' && !isVendor;
                setFilters(prev => {
                  const next = { ...prev, asal: value };
                  if (value === 'all') {
                    next.vendor = 'all';
                    next.karyawan = 'all';
                  } else if (isVendor) {
                    next.karyawan = 'all';
                  } else if (isKaryawan) {
                    next.vendor = 'all';
                  }
                  return next;
                });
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
                value={filters.vendor}
                onChange={(e) => setFilters(prev => ({ ...prev, vendor: e.target.value }))}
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
                value={filters.karyawan}
                onChange={(e) => setFilters(prev => ({ ...prev, karyawan: e.target.value }))}
                title="Filter tipe karyawan"
              >
                <option value="all">Semua Tipe Karyawan</option>
                {karyawanList.map(k => (
                  <option key={k.karyawan_id} value={k.tipe_karyawan}>{k.tipe_karyawan}</option>
                ))}
              </select>
            </div>
          )}

          {hasAppliedFilter && (
            <button type="button" className="rekap-reset-toolbar-btn" onClick={resetFilters}>
              Reset
            </button>
          )}

          {exportError && (
            <span className="rekap-export-error">{exportError}</span>
          )}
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
              <h2 className="rekap-modal-title">Detail Pekerja & Kesehatan</h2>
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
                <p><strong>Tanggal Lahir:</strong> {formatDateId(selectedPekerja.tanggal_lahir)}</p>
                <p><strong>Umur:</strong> {selectedPekerja.umur ? `${selectedPekerja.umur} tahun` : '-'}</p>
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
                <p>
                  <strong>Tekanan Darah:</strong>{' '}
                  <span className={isRekapUnfitCause('tekanan_darah', selectedPekerja.tekanan_darah) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.tekanan_darah || '-'}
                  </span>
                </p>
                <p>
                  <strong>Suhu:</strong>{' '}
                  <span className={isRekapUnfitCause('suhu', selectedPekerja.suhu) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.suhu ? `${selectedPekerja.suhu} °C` : '-'}
                  </span>
                </p>
                <p>
                  <strong>Nadi:</strong>{' '}
                  <span className={isRekapUnfitCause('nadi', selectedPekerja.nadi) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.nadi ? `${selectedPekerja.nadi} x/menit` : '-'}
                  </span>
                </p>
                <p>
                  <strong>SpO2:</strong>{' '}
                  <span className={isRekapUnfitCause('spo2', selectedPekerja.spo2) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.spo2 ? `${selectedPekerja.spo2} %` : '-'}
                  </span>
                </p>
                <p>
                  <strong>Romberg Test:</strong>{' '}
                  <span className={isRekapUnfitCause('romberg_test', selectedPekerja.romberg_test) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.romberg_test !== null && selectedPekerja.romberg_test !== undefined && selectedPekerja.romberg_test !== ''
                      ? (typeof selectedPekerja.romberg_test === 'boolean' ? (selectedPekerja.romberg_test ? 'Positif' : 'Negatif') : String(selectedPekerja.romberg_test))
                      : '-'}
                  </span>
                </p>
                <p>
                  <strong>Penyakit Sekarang:</strong>{' '}
                  <span className={isRekapUnfitCause('penyakit_sekarang', selectedPekerja.penyakit_sekarang) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.penyakit_sekarang || '-'}
                  </span>
                </p>
                <p>
                  <strong>Riwayat Penyakit:</strong>{' '}
                  <span className={isRekapUnfitCause('riwayat_penyakit', selectedPekerja.riwayat_penyakit) ? 'rekap-val-unfit' : undefined}>
                    {selectedPekerja.riwayat_penyakit || '-'}
                  </span>
                </p>
                <p><strong>Petugas Medis:</strong> {selectedPekerja.petugas_medis || '-'}</p>
                <p><strong>Status Dilengkapi:</strong> {selectedPekerja.status_dilengkapi ? 'Ya' : 'Tidak'}</p>
              </div>
            </div>
            <div className="rekap-modal-footer">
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
