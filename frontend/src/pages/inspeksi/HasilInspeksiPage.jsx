import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './HasilInspeksiPage.css';
import { CHECKLIST_DATA } from './ChecklistPage';

/**
 * Mapping nama kolom DB (boolean) per jenis inspeksi.
 * Urutan harus SAMA PERSIS dengan CHECKLIST_DATA[jenis].items
 * sehingga DB_COLUMNS[i] ↔ CHECKLIST_DATA[jenis].items[i].
 */
const DB_COLUMNS = {
  'emergency-lamp': [
    'bersih_dari_kotoran',
    'kondisi_lampu_baik',
    'tidak_ada_penghalang',
    'terpasang_stabil',
    'indikator_charge_menyala',
    'otomatis_menyala_saat_test',
    'kedua_led_menyala',
    'arah_fokus_evakuasi',
  ],
  'safety-shower': [
    'mudah_diakses',
    'main_valve_open',
    'handle_shower_baik',
    'shower_menyala_otomatis',
    'air_shower_jernih',
    'handle_eyewash_baik',
    'eyewash_tertutup',
    'penutup_eyewash_otomatis',
    'eyewash_menyala_otomatis',
    'air_eyewash_jernih',
    'saluran_pembuangan_lancar',
  ],
  'spill-kit': [
    'box_kondisi_baik',
    'hazmat_tersedia_baik',
    'kacamata_tersedia_baik',
    'sarung_tangan_tersedia_baik',
    'masker_tersedia_baik',
    'kantong_limbah_tersedia_baik',
    'absorbent_pad_tersedia_baik',
  ],
};

/**
 * Membangun hasilList dari data detail API (InspeksiDetailResponse).
 *
 * @param {object} detail   - response dari GET /api/inspeksi/{id}
 * @param {string} jenis    - 'emergency-lamp' | 'safety-shower' | 'spill-kit'
 * @returns {Array<{item:string, status:string|null, catatan:string|null, bukti_gambar:string|null}>}
 */
function buildHasilFromDetail(detail, jenis) {
  const cfg = CHECKLIST_DATA[jenis];
  const cols = DB_COLUMNS[jenis];
  if (!cfg || !cols) return [];

  // Pilih objek checklist yang sesuai (hanya satu yang non-null)
  const chk = detail.detail_emergency_lamp
            || detail.detail_safety_shower
            || detail.detail_spill_kit
            || {};

  // Daftar temuan (variabel_inspeksi berisi label panjang dari ChecklistPage)
  const temuans = detail.temuans || [];

  return cfg.items.map((label, idx) => {
    const colName = cols[idx];
    // Boolean dari DB: true → 'yes', false → 'no', undefined → null
    const boolVal = colName != null ? chk[colName] : undefined;
    const status = boolVal === true ? 'yes' : boolVal === false ? 'no' : null;

    // Cari temuan yang cocok — variabel_inspeksi menyimpan label panjang
    const temuan = temuans.find(t => {
      const vi = (t.variabel_inspeksi || '').trim().toLowerCase();
      return vi === label.trim().toLowerCase();
    });

    return {
      item: label,
      status,
      catatan: temuan?.catatan || null,
      bukti_gambar: temuan?.bukti_gambar || null,
    };
  });
}

export default function HasilInspeksiPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || 'Pengguna';
  const handleSignOut = () => { logout(); navigate('/login'); };
  const [inspeksiList, setInspeksiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState(new Set());
  const [detailsData, setDetailsData] = useState({});


  // Fetch dari backend / storage
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/inspeksi');
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.data)) {
            setInspeksiList(json.data);
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.warn('Gagal memuat dari API /api/inspeksi:', err);
      }

      // Jika gagal koneksi ke API, ambil dari localStorage jika ada yang pernah di-submit di sesi ini
      const localData = JSON.parse(localStorage.getItem('saved_inspeksi_list') || '[]');
      setInspeksiList(localData);
      setLoading(false);
    };

    loadData();
  }, []);

  // Filter & Search logic
  const filteredData = useMemo(() => {
    return inspeksiList.filter((item) => {
      const matchJenis = filterJenis === 'ALL' || item.jenis === filterJenis || (item.jenis_inspeksi || '').toLowerCase().replace(' ', '-') === filterJenis;
      // Support both old localStorage keys (lokasi, inspektor) and new API keys (nama_lokasi, nama_inspektor)
      const lokasiStr = (item.lokasi || item.nama_lokasi || '').toLowerCase();
      const inspektorStr = (item.inspektor || item.nama_inspektor || '').toLowerCase();
      const tanggalStr = item.tanggal || item.tanggal_inspeksi || '';
      const q = searchQuery.toLowerCase();
      const matchSearch = lokasiStr.includes(q) || inspektorStr.includes(q) || tanggalStr.includes(searchQuery);
      return matchJenis && matchSearch;
    });
  }, [inspeksiList, filterJenis, searchQuery]);

  // Statistik Ringkas
  const stats = useMemo(() => {
    const total = inspeksiList.length;
    const getJenis = (i) => i.jenis || i.jenis_inspeksi || '';
    const lamp = inspeksiList.filter((i) => getJenis(i) === 'emergency-lamp' || getJenis(i) === 'Emergency Lamp').length;
    const shower = inspeksiList.filter((i) => getJenis(i) === 'safety-shower' || getJenis(i) === 'Safety Shower').length;
    const spill = inspeksiList.filter((i) => getJenis(i) === 'spill-kit' || getJenis(i) === 'Spill Kit').length;
    return { total, lamp, shower, spill };
  }, [inspeksiList]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        if (!detailsData[id]) {
          fetch(`/api/inspeksi/${id}`)
            .then(res => res.ok ? res.json() : null)
            .then(data => {
              if (data) setDetailsData(pd => ({ ...pd, [id]: data }));
            })
            .catch(err => console.error(err));
        }
      }
      return next;
    });
  };

  const handleDelete = async (e, id, lokasi, tanggal) => {
    e.stopPropagation();
    if (!window.confirm(`Apakah Anda yakin ingin menghapus data riwayat & hasil inspeksi di "${lokasi}" (Tanggal: ${tanggal})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/inspeksi/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setInspeksiList((prev) => prev.filter((item) => (item.id || item.inspeksi_id) !== id));
        const localData = JSON.parse(localStorage.getItem('saved_inspeksi_list') || '[]');
        const updatedLocal = localData.filter((item) => (item.id || item.inspeksi_id) !== id);
        localStorage.setItem('saved_inspeksi_list', JSON.stringify(updatedLocal));
        alert('Data inspeksi berhasil dihapus!');
      } else {
        const errorText = await res.text();
        alert('Gagal menghapus data dari server. ' + errorText);
      }
    } catch (err) {
      console.warn('Gagal menghubungi server untuk hapus, menghapus dari lokal:', err);
      setInspeksiList((prev) => prev.filter((item) => (item.id || item.inspeksi_id) !== id));
      const localData = JSON.parse(localStorage.getItem('saved_inspeksi_list') || '[]');
      const updatedLocal = localData.filter((item) => (item.id || item.inspeksi_id) !== id);
      localStorage.setItem('saved_inspeksi_list', JSON.stringify(updatedLocal));
      alert('Data inspeksi berhasil dihapus!');
    }
  };

  const getJenisBadgeClass = (jenis) => {
    switch (jenis) {
      case 'emergency-lamp':
        return 'badge-emergency-lamp';
      case 'safety-shower':
        return 'badge-safety-shower';
      case 'spill-kit':
        return 'badge-spill-kit';
      default:
        return '';
    }
  };

  const getJenisImage = (jenis) => {
    switch (jenis) {
      case 'emergency-lamp':
        return '/inspeksi_emergencylamp.png';
      case 'safety-shower':
        return '/inspeksi_safetyshower.jpg';
      case 'spill-kit':
        return '/inspeksi_spillkit.png';
    }
  };

  const getJenisWrapClass = (jenis) => {
    switch (jenis) {
      case 'emergency-lamp':
        return 'wrap-emergency-lamp';
      case 'safety-shower':
        return 'wrap-safety-shower';
      case 'spill-kit':
        return 'wrap-spill-kit';
      default:
        return '';
    }
  };

  return (
    <div className="ins-root">
      {/* ── Header ── */}
      <header className="ins-header">
        <span className="ins-brand">SINARMAS</span>
        <div className="ins-header-right">
          <span className="ins-user-name">{userName}</span>
          <button className="ins-signout-btn" onClick={handleSignOut}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="ins-main">
        {/* Page header */}
        <div style={{ marginBottom: '1rem' }}>
          <button className="ins-back-btn" onClick={() => navigate('/inspeksi')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Kembali
          </button>
        </div>
        <div className="ins-page-header">
          <h1 className="ins-page-title">Riwayat & Hasil Inspeksi</h1>
        </div>
        {/* Stats Banner */}
        <section className="hi-stats-grid">
          <div className="hi-stat-card">
            <div className="hi-stat-icon stat-icon-all">
              <img src="/inspeksi_hasilinspeksi.png" alt="Total" className="stat-img-icon" />
            </div>
            <div className="hi-stat-content">
              <span className="hi-stat-val">{stats.total}</span>
              <span className="hi-stat-lbl">Total Inspeksi</span>
            </div>
          </div>
          <div className="hi-stat-card">
            <div className="hi-stat-icon stat-icon-lamp">
              <img src="/inspeksi_emergencylamp.png" alt="Emergency Lamp" className="stat-img-icon" />
            </div>
            <div className="hi-stat-content">
              <span className="hi-stat-val">{stats.lamp}</span>
              <span className="hi-stat-lbl">Emergency Lamp</span>
            </div>
          </div>
          <div className="hi-stat-card">
            <div className="hi-stat-icon stat-icon-shower">
              <img src="/inspeksi_safetyshower.jpg" alt="Safety Shower" className="stat-img-icon" />
            </div>
            <div className="hi-stat-content">
              <span className="hi-stat-val">{stats.shower}</span>
              <span className="hi-stat-lbl">Safety Shower</span>
            </div>
          </div>
          <div className="hi-stat-card">
            <div className="hi-stat-icon stat-icon-spill">
              <img src="/inspeksi_spillkit.png" alt="Spill Kit" className="stat-img-icon" />
            </div>
            <div className="hi-stat-content">
              <span className="hi-stat-val">{stats.spill}</span>
              <span className="hi-stat-lbl">Spill Kit</span>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="hi-controls">
          <div className="hi-filters">
            <button
              className={`hi-filter-btn ${filterJenis === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterJenis('ALL')}
            >
              <span>Semua ({stats.total})</span>
            </button>
            <button
              className={`hi-filter-btn ${filterJenis === 'emergency-lamp' ? 'active' : ''}`}
              onClick={() => setFilterJenis('emergency-lamp')}
            >
              <span>Emergency Lamp</span>
            </button>
            <button
              className={`hi-filter-btn ${filterJenis === 'safety-shower' ? 'active' : ''}`}
              onClick={() => setFilterJenis('safety-shower')}
            >
              <span>Safety Shower</span>
            </button>
            <button
              className={`hi-filter-btn ${filterJenis === 'spill-kit' ? 'active' : ''}`}
              onClick={() => setFilterJenis('spill-kit')}
            >
              <span>Spill Kit</span>
            </button>
          </div>

          <div className="hi-search-wrap">
            <svg className="hi-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="hi-search-input"
              placeholder="Cari lokasi, inspektor, tanggal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </section>

        {/* Results List */}
        <section className="hi-list">
          {loading ? (
            <div className="hi-empty">
              <p>Memuat data hasil inspeksi...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="hi-empty">
              <div className="hi-empty-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h3 className="hi-empty-title">Data Tidak Ditemukan</h3>
              <p className="hi-empty-text">
                Tidak ada riwayat inspeksi yang cocok dengan filter atau kata kunci pencarian Anda.
              </p>
            </div>
          ) : (
            filteredData.map((item) => {
              // Normalize: support both localStorage shape & new API shape
              const id = item.id || item.inspeksi_id;
              const jenis = (item.jenis || item.jenis_inspeksi || '').toLowerCase().replace(' ', '-');
              const lokasi = item.lokasi || item.nama_lokasi || '—';
              const tanggal = item.tanggal || '';
              const jam = item.jam || '';
              const inspektor = item.inspektor || item.nama_inspektor || '—';
              const isExpanded = expandedIds.has(id);
              const hasTemuan = item.status_inspeksi === 'Tidak Baik';
              
               // Bangun hasilList dari data detail API
               let hasilList = [];

               if (detailsData[id]) {
                 // Sudah punya data detail → bangun dari checklist boolean + temuan
                 hasilList = buildHasilFromDetail(detailsData[id], jenis);
               } else if (item.hasil && item.hasil.length) {
                 // Fallback: data lokal (dari localStorage saat submit offline)
                 hasilList = item.hasil;
               }

               const yesCount = hasilList.filter(h => h.status === 'yes').length;
               const noCount = hasilList.filter(h => h.status === 'no').length;

              return (
                <div
                  key={id}
                  className={`hi-card ${hasTemuan ? 'has-temuan' : 'all-ok'}`}
                >
                  {/* Header row */}
                  <div className="hi-card-header" onClick={() => toggleExpand(id)}>
                    <div className="hi-card-meta">
                      <div className={`hi-card-badge-wrap ${getJenisWrapClass(jenis)}`}>
                        <img src={getJenisImage(jenis)} alt="" className="hi-card-type-img" />
                        <span className="hi-type-badge">
                          {item.jenisLabel || jenis}
                        </span>
                      </div>
                      <div className="hi-info-col">
                        <div className="hi-lokasi">{lokasi}</div>
                        <div className="hi-sub-meta">
                          <span>{tanggal}{jam ? ` (${jam})` : ''}</span>
                          <span className="hi-meta-divider">•</span>
                          <span>{inspektor}</span>
                        </div>
                      </div>
                    </div>

                    <div className="hi-card-actions">
                      <div className="hi-status-pills">
                        {hasilList.length > 0 ? (
                           <>
                             <span className="pill-yes">✓ {yesCount} Yes</span>
                             {noCount > 0 && <span className="pill-no">✗ {noCount} Temuan</span>}
                           </>
                        ) : (
                           <span className={hasTemuan ? "pill-no" : "pill-yes"}>
                             {hasTemuan ? "✗ Terdapat Temuan" : "✓ Semua Baik"}
                           </span>
                        )}
                      </div>
                      <button
                        className="hi-delete-btn"
                        onClick={(e) => handleDelete(e, id, lokasi, tanggal)}
                        title="Hapus Hasil Inspeksi Ini"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6m5 0V4a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                      </button>
                      <div className={`hi-expand-btn ${isExpanded ? 'open' : ''}`}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Drawer */}
                  {isExpanded && (
                    <div className="hi-card-details">
                      <span className="hi-details-section-title">
                        Rincian Item Pemeriksaan & Catatan Temuan
                      </span>
                      <div className="hi-items-table-wrap">
                        <table className="hi-items-table">
                          <thead>
                            <tr>
                              <th>No</th>
                              <th>Status</th>
                              <th>Item Pemeriksaan</th>
                              <th>Catatan Temuan / Keterangan</th>
                              <th>Bukti Gambar</th>
                            </tr>
                          </thead>
                          <tbody>
                            {hasilList.map((h, i) => (
                              <tr key={i} className={h.status === 'no' ? 'row-no' : ''}>
                                <td>{i + 1}</td>
                                <td className="td-status">
                                  {h.status ? (
                                    <span className={h.status === 'no' ? 'status-tag-no' : 'status-tag-yes'}>
                                      {h.status === 'no' ? 'NO' : 'YES'}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#cbd5e1' }}>—</span>
                                  )}
                                </td>
                                <td className="td-item">{h.item}</td>
                                <td className={`td-note ${h.status === 'no' ? 'has-note' : ''}`}>
                                  {h.catatan ? (
                                    <>{h.catatan}</>
                                  ) : h.status === 'no' ? (
                                    <span style={{ fontStyle: 'italic', color: '#94a3b8' }}>Tidak ada catatan</span>
                                  ) : (
                                    <span style={{ color: '#cbd5e1' }}>—</span>
                                  )}
                                </td>
                                <td className="td-photo">
                                  {h.status === 'no' ? (
                                    h.bukti_gambar ? (
                                      <div className="hi-photo-badge" onClick={() => window.open(h.bukti_gambar, '_blank')} title="Klik untuk membuka foto">
                                        <img src={h.bukti_gambar} alt="Bukti" className="hi-thumb" />
                                        <span className="hi-photo-lbl">Lihat Foto</span>
                                      </div>
                                    ) : (
                                      <span className="no-photo-badge">Gambar tidak ditemukan</span>
                                    )
                                  ) : (
                                    <span style={{ color: '#cbd5e1' }}>—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}

