import { useEffect, useState, useMemo, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  listPekerja,
  createKesehatan,
  updateKesehatan,
  deleteKesehatan,
  getKesehatanByPekerja,
  getAsal,
  getPekerjaan
} from './api';
import './DataKesehatanPage.css';

const getCurrentDateTimeLocal = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
};

const formatToDateTimeLocal = (dateStr) => {
  if (!dateStr) return getCurrentDateTimeLocal();
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return getCurrentDateTimeLocal();
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
};

const formatDateTimeDisplay = (dateStr) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const EMPTY_FORM = {
  status_kondisi: 'FIT',
  tekanan_darah: '',
  nadi: '',
  suhu: '',
  spo2: '',
  romberg_test: 'Negatif',
  penyakit_sekarang: '',
  riwayat_penyakit: '',
  petugas_medis: '',
  submitted_at: ''
};

export default function DataKesehatanPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || '-';

  const [pekerjaList, setPekerjaList] = useState([]);
  const [asalList, setAsalList] = useState([]);
  const [pekerjaanList, setPekerjaanList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'pending', 'uploaded'

  // Form State
  const [targetPekerja, setTargetPekerja] = useState(null); // Pekerja yg sedang diinput kesehatannya
  const [editingKesehatanId, setEditingKesehatanId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // History State
  const [historyPekerja, setHistoryPekerja] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Toast
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // ── Fetch Data ──
  const fetchPekerja = async () => {
    try {
      setLoading(true);
      const [data, asalData, pkjData] = await Promise.all([
        listPekerja(),
        getAsal(),
        getPekerjaan()
      ]);
      setAsalList(asalData);
      setPekerjaanList(pkjData);
      setPekerjaList(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPekerja();
  }, []);

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (targetPekerja) {
          setTargetPekerja(null);
          setEditingKesehatanId(null);
        } else if (historyPekerja) {
          setHistoryPekerja(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [targetPekerja, historyPekerja]);

  // ── Helpers ──
  const showToast = (msg, type = 'success') => {
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const openInputKesehatan = (p) => {
    setTargetPekerja(p);
    setEditingKesehatanId(null);
    setForm({
      ...EMPTY_FORM,
      petugas_medis: userName,
      submitted_at: getCurrentDateTimeLocal()
    });
  };

  const openHistory = async (p) => {
    setHistoryPekerja(p);
    setHistoryLoading(true);
    try {
      const dataKesList = await getKesehatanByPekerja(p.pekerja_id);
      setHistoryList(dataKesList || []);
    } catch (err) {
      showToast(err.message || 'Gagal mengambil riwayat kesehatan.', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const openEditSpecificKesehatan = (p, kes) => {
    setTargetPekerja(p);
    setEditingKesehatanId(kes.kesehatan_id);
    setForm({
      status_kondisi: kes.status_kondisi || 'FIT',
      tekanan_darah: kes.tekanan_darah || '',
      nadi: kes.nadi || '',
      suhu: kes.suhu || '',
      spo2: kes.spo2 || '',
      romberg_test: kes.romberg_test || 'Negatif',
      penyakit_sekarang: kes.penyakit_sekarang || '-',
      riwayat_penyakit: kes.riwayat_penyakit || '-',
      petugas_medis: kes.petugas_medis || userName,
      submitted_at: formatToDateTimeLocal(kes.submitted_at)
    });
  };

  const handleDeleteKesehatan = async (kesehatanId) => {
    if (!window.confirm('Hapus data pemeriksaan ini dari riwayat?')) return;
    try {
      await deleteKesehatan(kesehatanId);
      showToast('Pemeriksaan berhasil dihapus.', 'success');
      if (historyPekerja) {
        const updated = await getKesehatanByPekerja(historyPekerja.pekerja_id);
        setHistoryList(updated || []);
      }
      fetchPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus pemeriksaan.', 'error');
    }
  };

  const calculateStatus = (currentForm) => {
    try {
      // 1. Tekanan Darah (Sys: 90-140, Dia: 60-90)
      const tdParts = (currentForm.tekanan_darah || '').split('/');
      if (tdParts.length !== 2) return 'UNFIT';
      const sys = parseInt(tdParts[0], 10);
      const dia = parseInt(tdParts[1], 10);
      if (isNaN(sys) || isNaN(dia)) return 'UNFIT';
      if (sys < 90 || sys > 140) return 'UNFIT';
      if (dia < 60 || dia > 90) return 'UNFIT';

      // 2. Romberg Test
      if (currentForm.romberg_test !== 'Negatif') return 'UNFIT';

      // 3. Suhu (36 - 37.5)
      const suhu = parseFloat(currentForm.suhu);
      if (isNaN(suhu) || suhu < 36 || suhu > 37.5) return 'UNFIT';

      // 4. Nadi (60 - 100)
      const nadi = parseInt(currentForm.nadi, 10);
      if (isNaN(nadi) || nadi < 60 || nadi > 100) return 'UNFIT';

      // 5. SpO2 (>= 96)
      const spo2 = parseInt(currentForm.spo2, 10);
      if (isNaN(spo2) || spo2 < 96) return 'UNFIT';

      // Helper for ISBLANK
      const isBlank = (val) => {
        if (!val) return true;
        const s = val.trim().toLowerCase();
        return s === '' || s === '-' || s === 'tidak ada' || s === 'tidak' || s === 'nihil' || s === 'none' || s === 'n/a' || s === 'na';
      };

      // 6. Penyakit Sekarang (ISBLANK)
      if (!isBlank(currentForm.penyakit_sekarang)) return 'UNFIT';

      // 7. Riwayat Penyakit (No Epilepsi)
      if (currentForm.riwayat_penyakit && currentForm.riwayat_penyakit.toLowerCase().includes('epilepsi')) return 'UNFIT';

      return 'FIT';
    } catch (e) {
      return 'UNFIT';
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => {
      const nextForm = { ...prev, [name]: value };
      if (name !== 'status_kondisi' && name !== 'submitted_at') {
        nextForm.status_kondisi = calculateStatus(nextForm);
      }
      return nextForm;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targetPekerja) return;

    try {
      setSaving(true);

      const payloadKesehatan = {
        pekerja_id: targetPekerja.pekerja_id,
        status_kondisi: form.status_kondisi,
        tekanan_darah: form.tekanan_darah || "120/80",
        nadi: parseInt(form.nadi) || 80,
        suhu: parseFloat(form.suhu) || 36.5,
        spo2: parseInt(form.spo2) || 98,
        romberg_test: form.romberg_test || "Negatif",
        penyakit_sekarang: form.penyakit_sekarang || null,
        riwayat_penyakit: form.riwayat_penyakit || null,
        petugas_medis: form.petugas_medis || userName,
        submitted_at: form.submitted_at || null,
        status_dilengkapi: true
      };

      if (editingKesehatanId) {
        await updateKesehatan(editingKesehatanId, payloadKesehatan);
        showToast('Data Pemeriksaan berhasil diperbarui!', 'success');
      } else {
        await createKesehatan(payloadKesehatan);
        showToast('Data Pemeriksaan baru berhasil disimpan!', 'success');
      }

      setTargetPekerja(null);
      setEditingKesehatanId(null);
      if (historyPekerja) {
        const updated = await getKesehatanByPekerja(historyPekerja.pekerja_id);
        setHistoryList(updated || []);
      }
      fetchPekerja(); // Refresh list

    } catch (err) {
      showToast(err.message || 'Terjadi kesalahan', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Derived Data (Filter & Search) ──
  const filtered = useMemo(() => {
    return pekerjaList.filter(p => {
      // 1. Search text
      const term = searchQuery.toLowerCase();
      const matchName = p.nama_pekerja?.toLowerCase().includes(term);
      const matchJob = (pekerjaanList.find(pk => pk.pekerjaan_id === p.pekerjaan_id)?.jenis_pekerjaan || p.nama_pekerjaan || '').toLowerCase().includes(term);
      const matchAsal = (asalList.find(a => a.asal_id === p.asal_id)?.nama_asal || '').toLowerCase().includes(term);
      if (searchQuery && !(matchName || matchJob || matchAsal)) return false;

      // 2. Status Filter
      if (filterStatus !== 'all') {
        const hasChecks = (p.total_kesehatan > 0) || (p.status_upload === 'uploaded');
        if (filterStatus === 'uploaded' && !hasChecks) return false;
        if (filterStatus === 'pending' && hasChecks) return false;
      }

      return true;
    });
  }, [pekerjaList, asalList, pekerjaanList, searchQuery, filterStatus]);

  // Statistik
  const stats = useMemo(() => {
    const total = pekerjaList.length;
    const uploaded = pekerjaList.filter(p => (p.total_kesehatan > 0) || (p.status_upload === 'uploaded')).length;
    const pending = total - uploaded;
    return { total, uploaded, pending };
  }, [pekerjaList]);

  return (
    <div className="dk-root">
      {/* ── Header ── */}
      <header className="dk-header">
        <span className="dk-brand">SINARMAS</span>
        <div className="dk-header-right">
          <span className="dk-user-name">{userName}</span>
          <button className="dk-signout-btn" onClick={handleSignOut}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="dk-main">
        <div className="dk-page-header">
          <div>
            <button className="dk-back-btn" onClick={() => navigate('/fittowork')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              Kembali
            </button>
            <h1 className="dk-page-title">Data Kesehatan Pekerja</h1>
          </div>
        </div>

        {/* Stats */}
        <div className="dk-stats">
          <div className="dk-stat-card">
            <span className="dk-stat-label">TOTAL PEKERJA</span>
            <span className="dk-stat-value">{stats.total}</span>
          </div>
          <div className="dk-stat-card">
            <span className="dk-stat-label">BELUM CEK (PENDING)</span>
            <span className="dk-stat-value" style={{ color: '#854d0e' }}>{stats.pending}</span>
          </div>
          <div className="dk-stat-card orange">
            <span className="dk-stat-label">SUDAH CEK (UPLOADED)</span>
            <span className="dk-stat-value" style={{ color: '#16a34a' }}>{stats.uploaded}</span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="dk-toolbar">
          <select
            className="dk-search"
            style={{ paddingLeft: '0.8rem', minWidth: '150px', flex: '0 1 auto' }}
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
          >
            <option value="all">Semua Status</option>
            <option value="pending">Pending (Belum Cek)</option>
            <option value="uploaded">Uploaded (Sudah Cek)</option>
          </select>

          <div className="dk-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              className="dk-search"
              placeholder="Cari pekerja, asal, atau jenis..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="dk-table-wrap">
          {loading ? (
            <div className="dk-loading">Memuat data...</div>
          ) : filtered.length === 0 ? (
            <div className="dk-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              Tidak ada data yang sesuai filter
            </div>
          ) : (
            <div className="dk-table-scroll">
              <table className="dk-table">
                <thead>
                  <tr>
                    <th>NO</th>
                    <th>NAMA PEKERJA</th>
                    <th>UMUR</th>
                    <th>ASAL</th>
                    <th>JENIS PEKERJAAN</th>
                    <th>AREA KERJA</th>
                    <th>STATUS PEMERIKSAAN</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => {
                    const checkCount = p.total_kesehatan ?? (p.status_upload === 'uploaded' ? 1 : 0);
                    const hasChecked = checkCount > 0;

                    return (
                      <tr key={p.pekerja_id}>
                        <td style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{p.nama_pekerja}</td>
                        <td>{p.umur ?? '—'}</td>
                        <td>{p.nama_asal || p.asal_nama || asalList.find(a => String(a.asal_id) === String(p.asal_id))?.nama_asal ?? '—'}</td>
                        <td>{p.jenis_pekerjaan || pekerjaanList.find(pk => String(pk.pekerjaan_id) === String(p.pekerjaan_id))?.jenis_pekerjaan ?? p.nama_pekerjaan ?? '—'}</td>
                        <td>{p.area_kerja ?? '—'}</td>
                        <td>
                          <div className="dk-status-cell">
                            {hasChecked ? (
                              <>
                                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                  <span className="dk-badge-count checked">{checkCount}x Cek</span>
                                  {p.latest_status_kondisi && (
                                    <span className={`dk-badge-status ${p.latest_status_kondisi === 'FIT' ? 'fit' : 'unfit'}`}>
                                      {p.latest_status_kondisi}
                                    </span>
                                  )}
                                </div>
                                {p.latest_kesehatan_at && (
                                  <span className="dk-last-check">
                                    🕒 {formatDateTimeDisplay(p.latest_kesehatan_at)}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="dk-badge-count pending">Belum Cek</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="dk-actions-wrap">
                            <button
                              className="dk-add-btn"
                              style={{ padding: '0.4rem 0.8rem', fontSize: '0.7rem' }}
                              onClick={() => openInputKesehatan(p)}
                              title="Input pemeriksaan kesehatan"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                              </svg>
                              {hasChecked ? '+ Input Baru' : 'Input Kesehatan'}
                            </button>

                            {hasChecked && (
                              <button
                                className="dk-history-btn"
                                onClick={() => openHistory(p)}
                                title="Lihat riwayat pemeriksaan pekerja ini"
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '13px', height: '13px' }}>
                                  <circle cx="12" cy="12" r="10"></circle>
                                  <polyline points="12 6 12 12 16 14"></polyline>
                                </svg>
                                Riwayat ({checkCount})
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ── Modal Input / Edit Kesehatan ── */}
      {targetPekerja && (
        <div className="dk-overlay" onClick={(e) => { if (e.target === e.currentTarget) setTargetPekerja(null); }}>
          <div className="dk-modal">
            <div className="dk-modal-header">
              <div>
                <h2 className="dk-modal-title">
                  {editingKesehatanId ? 'Edit Pemeriksaan Kesehatan' : 'Input Pemeriksaan Kesehatan'}
                </h2>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Pekerja: <strong style={{ color: '#0f172a' }}>{targetPekerja.nama_pekerja}</strong>
                </div>
              </div>
              <button className="dk-modal-close" onClick={() => { setTargetPekerja(null); setEditingKesehatanId(null); }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="dk-modal-body">
                {/* Waktu Pemeriksaan */}
                <div style={{ marginBottom: '1.2rem', padding: '0.9rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <label className="dk-form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#1e293b', fontWeight: 700 }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '15px', height: '15px', color: '#f97316' }}>
                      <circle cx="12" cy="12" r="10"></circle>
                      <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    Waktu & Tanggal Pemeriksaan <span style={{ color: 'red' }}>*</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="dk-form-input"
                    name="submitted_at"
                    value={form.submitted_at || getCurrentDateTimeLocal()}
                    onChange={handleChange}
                    required
                    style={{ background: '#fff', marginTop: '0.4rem', fontWeight: 600 }}
                  />
                  <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
                    Catat jam & tanggal saat pemeriksaan dilakukan. Dapat disesuaikan bila input data susulan.
                  </span>
                </div>

                <div className="dk-form-grid">
                  <div className="dk-form-group">
                    <label className="dk-form-label">Status Kondisi</label>
                    <input
                      type="text"
                      className="dk-form-input"
                      name="status_kondisi"
                      value={form.status_kondisi}
                      readOnly
                      style={{
                        fontWeight: 'bold',
                        color: form.status_kondisi === 'FIT' ? '#16a34a' : '#dc2626',
                        backgroundColor: '#f1f5f9',
                        cursor: 'not-allowed'
                      }}
                    />
                  </div>
                  <div className="dk-form-group">
                    <label className="dk-form-label">Tekanan Darah (cth. 120/80) <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="text" className="dk-form-input" name="tekanan_darah"
                      placeholder="120/80" value={form.tekanan_darah} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group">
                    <label className="dk-form-label">Nadi (x/mnt) <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="number" className="dk-form-input" name="nadi"
                      placeholder="80" value={form.nadi} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group">
                    <label className="dk-form-label">Suhu (°C) <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="number" step="0.1" className="dk-form-input" name="suhu"
                      placeholder="36.5" value={form.suhu} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group">
                    <label className="dk-form-label">SpO2 (%) <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="number" className="dk-form-input" name="spo2"
                      placeholder="98" value={form.spo2} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group">
                    <label className="dk-form-label">Romberg Test <span style={{ color: 'red' }}>*</span></label>
                    <select
                      className="dk-form-select" name="romberg_test"
                      value={form.romberg_test} onChange={handleChange} required
                    >
                      <option value="Negatif">Negatif</option>
                      <option value="Positif">Positif</option>
                    </select>
                  </div>
                  <div className="dk-form-group full-col">
                    <label className="dk-form-label">Penyakit Sekarang <span style={{ color: 'red' }}>*</span></label>
                    <textarea
                      className="dk-form-textarea" name="penyakit_sekarang"
                      placeholder="Tulis '-' atau 'Tidak ada' jika sehat..." value={form.penyakit_sekarang} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group full-col">
                    <label className="dk-form-label">Riwayat Penyakit Dahulu <span style={{ color: 'red' }}>*</span></label>
                    <textarea
                      className="dk-form-textarea" name="riwayat_penyakit"
                      placeholder="Tulis '-' atau 'Tidak ada' jika nihil..." value={form.riwayat_penyakit} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group full-col">
                    <label className="dk-form-label">Nama Petugas Medis <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="text" className="dk-form-input" name="petugas_medis"
                      placeholder="Nama Petugas Medis..." value={form.petugas_medis} onChange={handleChange} required
                    />
                  </div>
                </div>
              </div>
              <div className="dk-modal-footer">
                <button type="button" className="dk-btn-cancel" onClick={() => { setTargetPekerja(null); setEditingKesehatanId(null); }} disabled={saving}>Batal</button>
                <button type="submit" className="dk-btn-save" disabled={saving}>
                  {saving ? 'Menyimpan...' : (editingKesehatanId ? 'Perbarui Pemeriksaan' : 'Simpan Pemeriksaan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Riwayat Pemeriksaan ── */}
      {historyPekerja && (
        <div className="dk-overlay" onClick={(e) => { if (e.target === e.currentTarget) setHistoryPekerja(null); }}>
          <div className="dk-modal dk-history-modal">
            <div className="dk-modal-header">
              <div>
                <h2 className="dk-modal-title">Riwayat Pemeriksaan Kesehatan</h2>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Pekerja: <strong style={{ color: '#0f172a' }}>{historyPekerja.nama_pekerja}</strong> ({historyList.length} kali pemeriksaan)
                </div>
              </div>
              <button className="dk-modal-close" onClick={() => setHistoryPekerja(null)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div className="dk-modal-body">
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                <button
                  className="dk-add-btn"
                  style={{ fontSize: '0.75rem', padding: '0.45rem 0.9rem' }}
                  onClick={() => {
                    openInputKesehatan(historyPekerja);
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                  + Tambah Pemeriksaan Baru
                </button>
              </div>

              {historyLoading ? (
                <div className="dk-loading">Memuat riwayat pemeriksaan...</div>
              ) : historyList.length === 0 ? (
                <div className="dk-history-empty">
                  Belum ada catatan pemeriksaan kesehatan untuk pekerja ini.
                </div>
              ) : (
                <div className="dk-history-list">
                  {historyList.map((item, idx) => (
                    <div key={item.kesehatan_id} className="dk-history-card">
                      <div className="dk-history-card-header">
                        <div className="dk-history-card-time">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '15px', height: '15px', color: '#64748b' }}>
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                          </svg>
                          <span>{formatDateTimeDisplay(item.submitted_at)}</span>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>
                            (Pemeriksaan #{historyList.length - idx})
                          </span>
                        </div>
                        <span className={`dk-badge-status ${item.status_kondisi === 'FIT' ? 'fit' : 'unfit'}`}>
                          {item.status_kondisi || 'FIT'}
                        </span>
                      </div>

                      <div className="dk-history-vitals-grid">
                        <div className="dk-vital-box">
                          <div className="dk-vital-label">Tekanan Darah</div>
                          <div className="dk-vital-value">{item.tekanan_darah || '-'}</div>
                        </div>
                        <div className="dk-vital-box">
                          <div className="dk-vital-label">Nadi</div>
                          <div className="dk-vital-value">{item.nadi ? `${item.nadi} bpm` : '-'}</div>
                        </div>
                        <div className="dk-vital-box">
                          <div className="dk-vital-label">Suhu</div>
                          <div className="dk-vital-value">{item.suhu ? `${item.suhu} °C` : '-'}</div>
                        </div>
                        <div className="dk-vital-box">
                          <div className="dk-vital-label">SpO2</div>
                          <div className="dk-vital-value">{item.spo2 ? `${item.spo2} %` : '-'}</div>
                        </div>
                        <div className="dk-vital-box">
                          <div className="dk-vital-label">Romberg</div>
                          <div className="dk-vital-value">{item.romberg_test || '-'}</div>
                        </div>
                      </div>

                      {(item.penyakit_sekarang || item.riwayat_penyakit) && (
                        <div className="dk-history-notes">
                          <div><strong>Keluhan Saat Ini:</strong> {item.penyakit_sekarang || '-'}</div>
                          <div style={{ marginTop: '0.2rem' }}><strong>Riwayat Penyakit:</strong> {item.riwayat_penyakit || '-'}</div>
                        </div>
                      )}

                      <div className="dk-history-card-footer">
                        <span className="dk-history-examiner">
                          Pemeriksa: {item.petugas_medis || '-'}
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            className="dk-history-btn"
                            style={{ padding: '0.25rem 0.55rem' }}
                            onClick={() => openEditSpecificKesehatan(historyPekerja, item)}
                          >
                            Edit
                          </button>
                          <button
                            className="dk-btn-danger"
                            onClick={() => handleDeleteKesehatan(item.kesehatan_id)}
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="dk-modal-footer">
              <button
                type="button"
                className="dk-btn-cancel"
                onClick={() => setHistoryPekerja(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast.show && (
        <div className={`dk-toast ${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
