import { useEffect, useState, useMemo, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { listPekerja, createKesehatan, updateKesehatan, deleteKesehatan, getKesehatanByPekerja, updatePekerja, getAsal, getPekerjaan } from './api';
import './DataKesehatanPage.css';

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
  submitted_at: null
};

function StatusBadge({ value }) {
  if (value === 'uploaded') return <span className="dk-badge uploaded">Uploaded</span>;
  if (value === 'pending') return <span className="dk-badge pending">Pending</span>;
  return <span className="dk-badge default">{value || 'N/A'}</span>;
}

export default function DataKesehatanPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || '-';
  const role = user?.roles ? user.roles[0] : null;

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

  // Toast
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // ── Auth guard ──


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
    setForm({ ...EMPTY_FORM, petugas_medis: userName });
  };

  const openEditKesehatan = async (p) => {
    try {
      setLoading(true);
      const dataKesList = await getKesehatanByPekerja(p.pekerja_id);
      if (dataKesList && dataKesList.length > 0) {
        const latestKes = dataKesList[0];
        setTargetPekerja(p);
        setEditingKesehatanId(latestKes.kesehatan_id);
        setForm({
          status_kondisi: latestKes.status_kondisi || 'FIT',
          tekanan_darah: latestKes.tekanan_darah || '',
          nadi: latestKes.nadi || '',
          suhu: latestKes.suhu || '',
          spo2: latestKes.spo2 || '',
          romberg_test: latestKes.romberg_test || 'Negatif',
          penyakit_sekarang: latestKes.penyakit_sekarang || '-',
          riwayat_penyakit: latestKes.riwayat_penyakit || '-',
          petugas_medis: latestKes.petugas_medis || userName,
          submitted_at: latestKes.submitted_at || null
        });
      } else {
        openInputKesehatan(p);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteKesehatan = async (p) => {
    try {
      const dataKesList = await getKesehatanByPekerja(p.pekerja_id);
      if (!dataKesList || dataKesList.length === 0) {
        showToast('Tidak ada data kesehatan untuk dihapus.', 'error');
        return;
      }
      if (!window.confirm(`Hapus data kesehatan untuk ${p.nama_pekerja}?`)) return;

      const latestKes = dataKesList[0];
      await deleteKesehatan(latestKes.kesehatan_id);
      // Reset status_upload back to pending since health check was removed
      if (p.status_upload === 'uploaded') {
        await updatePekerja(p.pekerja_id, { status_upload: 'pending' });
      }
      showToast('Data Kesehatan berhasil dihapus!', 'success');
      fetchPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus data kesehatan', 'error');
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

      // Helper for ISBLANK that also accepts common empty placeholders since fields are now required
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
      if (name !== 'status_kondisi') {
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

      // 1. Format payload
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
        status_dilengkapi: true
      };

      // 2. Kirim data kesehatan
      if (editingKesehatanId) {
        await updateKesehatan(editingKesehatanId, payloadKesehatan);
      } else {
        await createKesehatan(payloadKesehatan);
        if (targetPekerja.status_upload !== 'uploaded') {
          await updatePekerja(targetPekerja.pekerja_id, { status_upload: 'uploaded' });
        }
      }

      showToast('Data Kesehatan berhasil disimpan!', 'success');
      setTargetPekerja(null);
      setEditingKesehatanId(null);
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
      const matchJob = p.pekerjaan?.jenis_pekerjaan?.toLowerCase().includes(term);
      const matchAsal = p.asal?.nama_asal?.toLowerCase().includes(term);
      if (searchQuery && !(matchName || matchJob || matchAsal)) return false;

      // 2. Status Filter
      if (filterStatus !== 'all' && p.status_upload !== filterStatus) return false;

      return true;
    });
  }, [pekerjaList, searchQuery, filterStatus]);

  // Statistik
  const stats = useMemo(() => {
    const total = pekerjaList.length;
    const uploaded = pekerjaList.filter(p => p.status_upload === 'uploaded').length;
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
            <option value="pending">Pending</option>
            <option value="uploaded">Uploaded</option>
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
                    <th>STATUS UPLOAD</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => (
                    <tr key={p.pekerja_id}>
                      <td style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>{p.nama_pekerja}</td>
                      <td>{p.umur ?? '—'}</td>
                      <td>{asalList.find(a => a.asal_id === p.asal_id)?.nama_asal ?? '—'}</td>
                      <td>{pekerjaanList.find(pk => pk.pekerjaan_id === p.pekerjaan_id)?.jenis_pekerjaan ?? '—'}</td>
                      <td>{p.area_kerja ?? '—'}</td>
                      <td><StatusBadge value={p.status_upload} /></td>
                      <td>
                        {p.status_upload === 'pending' ? (
                          <button
                            className="dk-add-btn"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.7rem' }}
                            onClick={() => openInputKesehatan(p)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="12" y1="5" x2="12" y2="19"></line>
                              <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            Input Kesehatan
                          </button>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.7rem', color: '#16a34a', fontStyle: 'italic' }}>
                              Telah Diupload
                            </span>
                            <button
                              className="dk-btn-cancel"
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.7rem', color: '#0f172a', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '4px' }}
                              onClick={() => openEditKesehatan(p)}
                            >
                              Edit
                            </button>
                            <button
                              className="dk-btn-cancel"
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.7rem', color: '#dc2626', border: '1px solid #fecaca', background: '#fff', borderRadius: '4px' }}
                              onClick={() => handleDeleteKesehatan(p)}
                            >
                              Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ── Modal Input Kesehatan ── */}
      {targetPekerja && (
        <div className="dk-overlay" onClick={(e) => { if (e.target === e.currentTarget) setTargetPekerja(null); }}>
          <div className="dk-modal">
            <div className="dk-modal-header">
              <h2 className="dk-modal-title">{editingKesehatanId ? 'Edit Data Kesehatan' : 'Input Data Kesehatan'}</h2>
              <button className="dk-modal-close" onClick={() => { setTargetPekerja(null); setEditingKesehatanId(null); }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="dk-modal-body">
                <div style={{ marginBottom: '1.2rem', padding: '0.8rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e8edf3' }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600, marginBottom: '0.2rem' }}>Pekerja</div>
                  <div style={{ fontSize: '0.9rem', color: '#0f172a', fontWeight: 700 }}>{targetPekerja.nama_pekerja}</div>
                  {form.submitted_at && (
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.4rem', fontStyle: 'italic' }}>
                      Terakhir diupdate pada {new Date(form.submitted_at).toLocaleString('id-ID')}
                    </div>
                  )}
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
                  {saving ? 'Menyimpan...' : (editingKesehatanId ? 'Update Data Kesehatan' : 'Simpan Data Kesehatan')}
                </button>
              </div>
            </form>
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
