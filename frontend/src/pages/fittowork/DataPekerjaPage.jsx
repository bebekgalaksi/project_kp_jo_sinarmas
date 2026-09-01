import { useState, useEffect, useCallback, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  listPekerja, createPekerja, updatePekerja, deletePekerja,
  getAsal, getKaryawan, getVendor, getPekerjaan
} from './api';
import './DataPekerjaPage.css';

/* ─── Toast helper ───────────────────────────────────── */
function Toast({ msg, type, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  return <div className={`dp-toast ${type}`}>{msg}</div>;
}

/* ─── Status badge helper ────────────────────────────── */
function StatusBadge({ value }) {
  if (value === 'uploaded') return <span className="dk-badge uploaded">Uploaded</span>;
  if (value === 'pending') return <span className="dk-badge pending">Pending</span>;
  return <span className="dk-badge default">{value || 'N/A'}</span>;
}

/* ─── Empty form factory ─────────────────────────────── */
const EMPTY_FORM = {
  nama_pekerja: '',
  umur: '',
  asal_id: '',
  karyawan_id: '',
  vendor_id: '',
  nama_pekerjaan: '',
  pekerjaan_id: '',
  deskripsi_pekerjaan: '',
  area_kerja: '',
  nama_safety: '',
  status_upload: '',
};

/* ═══════════════════════════════════════════════════════ */
export default function DataPekerjaPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || '-';

  // ── Data states ──
  const [pekerjaList, setPekerjaList] = useState([]);
  const [asalList, setAsalList] = useState([]);
  const [karyawanList, setKaryawanList] = useState([]);
  const [vendorList, setVendorList] = useState([]);
  const [pekerjaanList, setPekerjaanList] = useState([]);

  // ── UI states ──
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);   // { msg, type }
  const [modal, setModal] = useState(false);  // tambah/edit
  const [editId, setEditId] = useState(null);   // null = add, id = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [delTarget, setDelTarget] = useState(null);   // pekerja obj for confirm delete
  const [viewTarget, setViewTarget] = useState(null); // pekerja obj for view detail

  // ── Auth guard ──
  // Removed custom Auth guard, handled by ProtectedRoute


  // ── Load lookup data ──
  useEffect(() => {
    Promise.all([getAsal(), getKaryawan(), getVendor(), getPekerjaan()])
      .then(([a, k, v, p]) => {
        setAsalList(a);
        setKaryawanList(k);
        setVendorList(v);
        setPekerjaanList(p);
      })
      .catch(() => { }); // lookup gagal tidak fatal
  }, []);

  // ── Load pekerja ──
  const loadPekerja = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listPekerja();
      setPekerjaList(data);
    } catch (e) {
      showToast(e.message || 'Gagal memuat data.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPekerja(); }, [loadPekerja]);

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modal) closeModal();
        else if (delTarget) setDelTarget(null);
        else if (viewTarget) setViewTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, delTarget, viewTarget]);

  // ── Toast helper ──
  const showToast = (msg, type = 'success') => setToast({ msg, type });

  // ── Filtered list ──
  const filtered = pekerjaList.filter(p =>
    p.nama_pekerja?.toLowerCase().includes(search.toLowerCase()) ||
    p.area_kerja?.toLowerCase().includes(search.toLowerCase()) ||
    p.nama_pekerjaan?.toLowerCase().includes(search.toLowerCase())
  );

  // ── Open modal: add ──
  const openAdd = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setModal(true);
  };

  // ── Open modal: edit ──
  const openEdit = (p) => {
    setEditId(p.pekerja_id);
    setForm({
      nama_pekerja: p.nama_pekerja || '',
      umur: p.umur != null ? String(p.umur) : '',
      asal_id: p.asal_id != null ? String(p.asal_id) : '',
      karyawan_id: p.karyawan_id != null ? String(p.karyawan_id) : '',
      vendor_id: p.vendor_id != null ? String(p.vendor_id) : '',
      nama_pekerjaan: p.nama_pekerjaan || '',
      pekerjaan_id: p.pekerjaan_id != null ? String(p.pekerjaan_id) : '',
      deskripsi_pekerjaan: p.deskripsi_pekerjaan || '',
      area_kerja: p.area_kerja || '',
      nama_safety: p.nama_safety || '',
      status_upload: p.status_upload || '',
    });
    setModal(true);
  };

  // ── Close modal ──
  const closeModal = () => { setModal(false); setEditId(null); setForm(EMPTY_FORM); };

  // ── Form field change ──
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => {
      const next = { ...prev, [name]: value };
      // Saat asal berubah, reset field yang tidak relevan
      if (name === 'asal_id') {
        const namaAsal = asalList.find(a => String(a.asal_id) === value)?.nama_asal || '';
        if (namaAsal.toLowerCase().includes('karyawan smart')) {
          next.vendor_id = '';      // reset vendor
        } else if (namaAsal.toLowerCase().includes('vendor') || namaAsal.toLowerCase().includes('kontraktor')) {
          next.karyawan_id = '';    // reset tipe karyawan
        } else {
          next.karyawan_id = '';
          next.vendor_id = '';
        }
      }
      return next;
    });
  };

  // ── Submit form ──
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama_pekerja.trim()) {
      showToast('Nama pekerja wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nama_pekerja: form.nama_pekerja.trim(),
        umur: form.umur !== '' ? Number(form.umur) : null,
        asal_id: form.asal_id !== '' ? Number(form.asal_id) : null,
        karyawan_id: form.karyawan_id !== '' ? Number(form.karyawan_id) : null,
        vendor_id: form.vendor_id !== '' ? Number(form.vendor_id) : null,
        nama_pekerjaan: form.nama_pekerjaan || null,
        pekerjaan_id: form.pekerjaan_id !== '' ? Number(form.pekerjaan_id) : null,
        deskripsi_pekerjaan: form.deskripsi_pekerjaan || null,
        area_kerja: form.area_kerja || null,
        nama_safety: form.nama_safety || null,
        status_upload: editId ? (form.status_upload || null) : 'pending',
      };

      if (editId) {
        await updatePekerja(editId, payload);
        showToast('Data pekerja berhasil diperbarui.');
      } else {
        await createPekerja(payload);
        showToast('Pekerja baru berhasil ditambahkan.');
      }
      closeModal();
      loadPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Confirm delete ──
  const handleDelete = async () => {
    if (!delTarget) return;
    try {
      await deletePekerja(delTarget.pekerja_id);
      showToast(`${delTarget.nama_pekerja} berhasil dihapus.`);
      setDelTarget(null);
      loadPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus data.', 'error');
      setDelTarget(null);
    }
  };

  const handleSignOut = () => { logout(); navigate('/login'); };

  // ─────────────────────────────────────────────────────
  return (
    <div className="dp-root">

      {/* ── Toast ── */}
      {toast && (
        <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />
      )}

      {/* ── Header ── */}
      <header className="dp-header">
        <span className="dp-brand">SINARMAS</span>
        <div className="dp-header-right">
          <span className="dp-user-name">{userName}</span>
          <button className="dp-signout-btn" onClick={handleSignOut}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="dp-main">

        {/* Page header */}
        <div style={{ marginBottom: '1rem' }}>
          <button className="dp-back-btn" onClick={() => navigate('/fittowork')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Kembali
          </button>
        </div>
        <div className="dp-page-header">
          <h1 className="dp-page-title">Data Pekerja</h1>
          <button id="tambah-pekerja-btn" className="dp-add-btn" onClick={openAdd}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Tambah Pekerja
          </button>
        </div>

        {/* Stats */}
        <div className="dp-stats">
          <div className="dp-stat-card orange">
            <span className="dp-stat-label">TOTAL PEKERJA</span>
            <span className="dp-stat-value">{pekerjaList.length}</span>
          </div>
          <div className="dp-stat-card">
            <span className="dp-stat-label">DITAMPILKAN</span>
            <span className="dp-stat-value">{filtered.length}</span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="dp-toolbar">
          <div className="dp-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="dp-search"
              type="text"
              placeholder="Cari nama, area, pekerjaan…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="dp-table-wrap">
          {loading ? (
            <div className="dp-loading">Memuat data…</div>
          ) : filtered.length === 0 ? (
            <div className="dp-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
              {search ? 'Tidak ada pekerja yang cocok.' : 'Belum ada data pekerja.'}
            </div>
          ) : (
            <div className="dp-table-scroll">
              <table className="dp-table">
                <thead>
                  <tr>
                    <th>NO</th>
                    <th>NAMA PEKERJA</th>
                    <th>UMUR</th>
                    <th>ASAL</th>
                    <th>TIPE KARYAWAN</th>
                    <th>VENDOR</th>
                    <th>PEKERJAAN</th>
                    <th>AREA KERJA</th>
                    <th>NAMA SAFETY</th>
                    <th>STATUS</th>
                    <th>TANGGAL</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => (
                    <tr 
                      key={p.pekerja_id} 
                      className="dp-clickable-row" 
                      onClick={() => setViewTarget(p)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setViewTarget(p);
                        }
                      }}
                    >
                      <td style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>{p.nama_pekerja}</td>
                      <td>{p.umur ?? '—'}</td>
                      <td>{p.nama_asal || p.asal_nama || asalList.find(a => String(a.asal_id) === String(p.asal_id))?.nama_asal || '—'}</td>
                      <td>{p.tipe_karyawan || p.karyawan_tipe || karyawanList.find(k => String(k.karyawan_id) === String(p.karyawan_id))?.tipe_karyawan || '—'}</td>
                      <td>{p.nama_vendor || p.vendor_nama || vendorList.find(v => String(v.vendor_id) === String(p.vendor_id))?.nama_vendor || '—'}</td>
                      <td>
                        <span title={p.deskripsi_pekerjaan || ''}>
                          {p.nama_pekerjaan || p.jenis_pekerjaan || pekerjaanList.find(pk => String(pk.pekerjaan_id) === String(p.pekerjaan_id))?.jenis_pekerjaan || '—'}
                        </span>
                      </td>
                      <td>{p.area_kerja || '—'}</td>
                      <td>{p.nama_safety || '—'}</td>
                      <td><StatusBadge value={p.status_upload} /></td>
                      <td style={{ fontSize: '0.78rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                        {p.submitted_at
                          ? new Date(p.submitted_at).toLocaleDateString('id-ID', {
                            day: '2-digit', month: 'short', year: 'numeric',
                          })
                          : '—'}
                      </td>
                      <td>
                        <div className="dp-action-btns">
                          <button
                            className="dp-btn-edit"
                            title="Edit"
                            onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            className="dp-btn-delete"
                            title="Hapus"
                            onClick={(e) => { e.stopPropagation(); setDelTarget(p); }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14H6L5 6" />
                              <path d="M10 11v6" /><path d="M14 11v6" />
                              <path d="M9 6V4h6v2" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ══ Modal Tambah / Edit ══ */}
      {modal && (
        <div className="dp-overlay" onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
          <div className="dp-modal">
            <div className="dp-modal-header">
              <h2 className="dp-modal-title">
                {editId ? 'Edit Data Pekerja' : 'Tambah Pekerja Baru'}
              </h2>
              <button className="dp-modal-close" onClick={closeModal}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="dp-modal-body">
                <div className="dp-form-grid">

                  {/* Nama Pekerja */}
                  <div className="dp-form-group full-col">
                    <label className="dp-form-label">NAMA PEKERJA <span style={{ color: '#f97316' }}>*</span></label>
                    <input
                      name="nama_pekerja"
                      className="dp-form-input"
                      placeholder="Masukkan nama lengkap pekerja"
                      value={form.nama_pekerja}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* Umur */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">UMUR</label>
                    <input
                      name="umur"
                      type="number"
                      min="15" max="99"
                      className="dp-form-input"
                      placeholder="Contoh: 30"
                      value={form.umur}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Asal */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">ASAL</label>
                    <select name="asal_id" className="dp-form-select" value={form.asal_id} onChange={handleChange}>
                      <option value="">— Pilih Asal —</option>
                      {asalList.map(a => (
                        <option key={a.asal_id} value={a.asal_id}>{a.nama_asal}</option>
                      ))}
                    </select>
                  </div>

                  {/* Tipe Karyawan — tampil hanya jika Asal = Karyawan SMART */}
                  {(() => {
                    const nama = asalList.find(a => String(a.asal_id) === String(form.asal_id))?.nama_asal || '';
                    const isKaryawanSmart = nama.toLowerCase().includes('karyawan smart');
                    const isVendor = nama.toLowerCase().includes('vendor') || nama.toLowerCase().includes('kontraktor');
                    if (!form.asal_id) return null;
                    if (isKaryawanSmart) return (
                      <div className="dp-form-group">
                        <label className="dp-form-label">TIPE KARYAWAN</label>
                        <select name="karyawan_id" className="dp-form-select" value={form.karyawan_id} onChange={handleChange}>
                          <option value="">— Pilih Tipe —</option>
                          {karyawanList.map(k => (
                            <option key={k.karyawan_id} value={k.karyawan_id}>{k.tipe_karyawan}</option>
                          ))}
                        </select>
                      </div>
                    );
                    if (isVendor) return (
                      <div className="dp-form-group">
                        <label className="dp-form-label">VENDOR</label>
                        <select name="vendor_id" className="dp-form-select" value={form.vendor_id} onChange={handleChange}>
                          <option value="">— Pilih Vendor —</option>
                          {vendorList.map(v => (
                            <option key={v.vendor_id} value={v.vendor_id}>{v.nama_vendor}</option>
                          ))}
                        </select>
                      </div>
                    );
                    return null;
                  })()}

                  {/* Jenis Pekerjaan */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">JENIS PEKERJAAN</label>
                    <select name="pekerjaan_id" className="dp-form-select" value={form.pekerjaan_id} onChange={handleChange}>
                      <option value="">— Pilih Jenis —</option>
                      {pekerjaanList.map(p => (
                        <option key={p.pekerjaan_id} value={p.pekerjaan_id}>{p.jenis_pekerjaan}</option>
                      ))}
                    </select>
                  </div>

                  {/* Nama Pekerjaan */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">NAMA PEKERJAAN</label>
                    <input
                      name="nama_pekerjaan"
                      className="dp-form-input"
                      placeholder="Nama spesifik pekerjaan"
                      value={form.nama_pekerjaan}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Area Kerja */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">AREA KERJA</label>
                    <input
                      name="area_kerja"
                      className="dp-form-input"
                      placeholder="Contoh: Boiler, Workshop"
                      value={form.area_kerja}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Nama Safety */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">NAMA SAFETY</label>
                    <input
                      name="nama_safety"
                      className="dp-form-input"
                      placeholder="Nama petugas safety"
                      value={form.nama_safety}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Status Upload - Hanya tampil jika sedang Edit */}
                  {editId && (
                    <div className="dp-form-group">
                      <label className="dp-form-label">STATUS UPLOAD</label>
                      <select name="status_upload" className="dp-form-select" value={form.status_upload} onChange={handleChange}>
                        <option value="">— Pilih Status —</option>
                        <option value="uploaded">Uploaded</option>
                        <option value="pending">Pending</option>
                      </select>
                    </div>
                  )}

                  {/* Deskripsi Pekerjaan */}
                  <div className="dp-form-group full-col">
                    <label className="dp-form-label">DESKRIPSI PEKERJAAN</label>
                    <textarea
                      name="deskripsi_pekerjaan"
                      className="dp-form-textarea"
                      placeholder="Uraian singkat mengenai pekerjaan…"
                      value={form.deskripsi_pekerjaan}
                      onChange={handleChange}
                    />
                  </div>

                </div>
              </div>

              <div className="dp-modal-footer">
                <button type="button" className="dp-btn-cancel" onClick={closeModal}>Batal</button>
                <button type="submit" className="dp-btn-save" disabled={saving}>
                  {saving ? 'Menyimpan…' : (editId ? 'Simpan Perubahan' : 'Tambah Pekerja')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Confirm Delete ══ */}
      {delTarget && (
        <div className="dp-overlay" onClick={e => { if (e.target === e.currentTarget) setDelTarget(null); }}>
          <div className="dp-confirm-modal">
            <div className="dp-confirm-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6" /><path d="M14 11v6" />
                <path d="M9 6V4h6v2" />
              </svg>
            </div>
            <h3 className="dp-confirm-title">Hapus Pekerja?</h3>
            <p className="dp-confirm-desc">
              Data <strong>{delTarget.nama_pekerja}</strong> akan dihapus secara permanen dan tidak dapat dikembalikan.
            </p>
            <div className="dp-confirm-actions">
              <button className="dp-btn-cancel" onClick={() => setDelTarget(null)}>Batal</button>
              <button className="dp-btn-confirm-delete" onClick={handleDelete}>Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ View Detail Modal ══ */}
      {viewTarget && (
        <div className="dp-overlay" onClick={e => { if (e.target === e.currentTarget) setViewTarget(null); }}>
          <div className="dp-modal">
            <div className="dp-modal-header">
              <h2 className="dp-modal-title">Detail Pekerja</h2>
              <button className="dp-modal-close" onClick={() => setViewTarget(null)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="dp-modal-body">
              <div className="dp-view-grid">
                <div className="dp-view-item">
                  <label>Nama Pekerja</label>
                  <span>{viewTarget.nama_pekerja || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Umur</label>
                  <span>{viewTarget.umur || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Asal</label>
                  <span>{viewTarget.nama_asal || viewTarget.asal_nama || asalList.find(a => String(a.asal_id) === String(viewTarget.asal_id))?.nama_asal || '—'}</span>
                </div>

                {/* Tampilkan tipe karyawan / vendor secara dinamis jika ada */}
                {(viewTarget.karyawan_id || viewTarget.tipe_karyawan || viewTarget.karyawan_tipe) && (
                  <div className="dp-view-item">
                    <label>Tipe Karyawan</label>
                    <span>{viewTarget.tipe_karyawan || viewTarget.karyawan_tipe || karyawanList.find(k => String(k.karyawan_id) === String(viewTarget.karyawan_id))?.tipe_karyawan || '—'}</span>
                  </div>
                )}
                {(viewTarget.vendor_id || viewTarget.nama_vendor || viewTarget.vendor_nama) && (
                  <div className="dp-view-item">
                    <label>Vendor</label>
                    <span>{viewTarget.nama_vendor || viewTarget.vendor_nama || vendorList.find(v => String(v.vendor_id) === String(viewTarget.vendor_id))?.nama_vendor || '—'}</span>
                  </div>
                )}

                <div className="dp-view-item">
                  <label>Jenis Pekerjaan</label>
                  <span>{viewTarget.jenis_pekerjaan || pekerjaanList.find(pk => String(pk.pekerjaan_id) === String(viewTarget.pekerjaan_id))?.jenis_pekerjaan || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Nama Pekerjaan (Spesifik)</label>
                  <span>{viewTarget.nama_pekerjaan || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Area Kerja</label>
                  <span>{viewTarget.area_kerja || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Nama Safety</label>
                  <span>{viewTarget.nama_safety || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Status Upload</label>
                  <span><StatusBadge value={viewTarget.status_upload} /></span>
                </div>
                <div className="dp-view-item full-col">
                  <label>Deskripsi Pekerjaan</label>
                  <p>{viewTarget.deskripsi_pekerjaan || '—'}</p>
                </div>
              </div>
            </div>
            <div className="dp-modal-footer">
              <button className="dp-btn-cancel" onClick={() => setViewTarget(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
