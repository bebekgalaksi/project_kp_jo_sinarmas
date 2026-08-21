import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './MaintenancePage.css';

const STATUS_OPTIONS = ['Belum diperbaiki', 'Sudah diperbaiki'];
const STATUS_COLORS = {
  'Belum diperbaiki': 'mt-pill-belum',
  'Sudah diperbaiki': 'mt-pill-sudah',
  'Pending': 'mt-pill-belum',
  'Proses': 'mt-pill-belum',
  'Selesai': 'mt-pill-sudah'
};
const JENIS_LABELS = { 'emergency-lamp': 'Emergency Lamp', 'safety-shower': 'Safety Shower', 'spill-kit': 'Spill Kit', 'Emergency Lamp': 'Emergency Lamp', 'Safety Shower': 'Safety Shower', 'Spill Kit': 'Spill Kit' };

/* ─── Add Maintenance Modal ─── */
function AddMaintenanceModal({ inspeksiList, currentUserId, userName, onSave, onClose }) {
  const [form, setForm] = useState({
    inspeksi_id: '',
    tanggal_perbaikan: new Date().toISOString().split('T')[0],
    waktu_perbaikan: new Date().toTimeString().slice(0, 5),
    nama_petugas: userName || '',
    tindakan_perbaikan: '',
    status_maintenance: 'Belum diperbaiki',
  });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.inspeksi_id) { setError('Pilih ID Inspeksi terlebih dahulu.'); return; }
    if (!form.tindakan_perbaikan.trim()) { setError('Tindakan perbaikan wajib diisi.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({
        ...form,
        inspeksi_id: Number(form.inspeksi_id),
        user_id: currentUserId,
      }, file);
    } catch (e) {
      setError(e.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-modal-overlay" onClick={onClose}>
      <div className="mt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <h3 className="mt-modal-title">Tambah Data Maintenance</h3>
          <button className="mt-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="mt-modal-body">
          <div className="mt-field">
            <label className="mt-label">ID INSPEKSI <span className="mt-required">*</span></label>
            <select
              className="mt-input"
              value={form.inspeksi_id}
              onChange={(e) => handleChange('inspeksi_id', e.target.value)}
            >
              <option value="">— Pilih Inspeksi —</option>
              {inspeksiList.map((ins) => (
                <option key={ins.inspeksi_id} value={ins.inspeksi_id}>
                  #{ins.inspeksi_id} — {JENIS_LABELS[ins.jenis_inspeksi] || ins.jenis_inspeksi} | {ins.nama_lokasi || `Lokasi #${ins.lokasi_id}`} ({ins.tanggal}) [{ins.status_inspeksi}]
                </option>
              ))}
            </select>
          </div>
          <div className="mt-grid-2">
            <div className="mt-field">
              <label className="mt-label">TANGGAL <span className="mt-required">*</span></label>
              <input
                type="date"
                className="mt-input"
                value={form.tanggal_perbaikan}
                onChange={(e) => handleChange('tanggal_perbaikan', e.target.value)}
              />
            </div>
            <div className="mt-field">
              <label className="mt-label">WAKTU <span className="mt-required">*</span></label>
              <input
                type="time"
                className="mt-input"
                value={form.waktu_perbaikan}
                onChange={(e) => handleChange('waktu_perbaikan', e.target.value)}
              />
            </div>
          </div>
          <div className="mt-field">
            <label className="mt-label">NAMA PETUGAS MAINTENANCE <span className="mt-required">*</span></label>
            <input
              type="text"
              className="mt-input"
              placeholder="Masukkan nama petugas maintenance..."
              value={form.nama_petugas}
              onChange={(e) => handleChange('nama_petugas', e.target.value)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">TINDAKAN MAINTENANCE <span className="mt-required">*</span></label>
            <textarea
              className="mt-input mt-textarea"
              placeholder="Deskripsikan tindakan perbaikan yang dilakukan…"
              rows={3}
              value={form.tindakan_perbaikan}
              onChange={(e) => handleChange('tindakan_perbaikan', e.target.value)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">FOTO HASIL MAINTENANCE (GAGAL/BERHASIL)</label>
            <input
              type="file"
              accept="image/*"
              className="mt-input"
              style={{ padding: '0.4rem' }}
              onChange={(e) => setFile(e.target.files[0] || null)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">STATUS MAINTENANCE</label>
            <div className="mt-status-radio">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`mt-radio-btn ${form.status_maintenance === s ? (s === 'Belum diperbaiki' ? 'active-belum' : 'active-sudah') : ''}`}
                  onClick={() => handleChange('status_maintenance', s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          {error && <div className="mt-modal-error">{error}</div>}
        </div>
        <div className="mt-modal-footer">
          <button className="mt-btn mt-btn-ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button className="mt-btn mt-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan…' : 'Tambah Maintenance'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Edit Status Modal ─── */
function EditStatusModal({ record, onSave, onClose, userName }) {
  const [status, setStatus] = useState(record.status_maintenance || 'Belum diperbaiki');
    const [tindakan, setTindakan] = useState(record.tindakan_perbaikan || '');
    const [tanggal, setTanggal] = useState(record.tanggal_perbaikan || new Date().toISOString().split('T')[0]);
    const [waktu, setWaktu] = useState(record.waktu_perbaikan || new Date().toTimeString().slice(0, 5));
    const [petugas, setPetugas] = useState(record.nama_petugas || userName || '');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave({
        status_maintenance: status,
        tindakan_perbaikan: tindakan,
        tanggal_perbaikan: tanggal,
        waktu_perbaikan: waktu,
        nama_petugas: petugas
      }, file);
    } catch (e) {
      setError(e.message || 'Gagal memperbarui maintenance.');
      setSaving(false);
    }
  };

  return (
    <div className="mt-modal-overlay" onClick={onClose}>
      <div className="mt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <h3 className="mt-modal-title">Update Maintenance #{record.maintenance_id}</h3>
          <button className="mt-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="mt-modal-body">
          {record.temuan_list && record.temuan_list.length > 0 && (
            <div className="mt-card-temuan-box" style={{ marginBottom: '0.75rem' }}>
              <div className="mt-card-temuan-title">
                ⚠️ Variabel Tidak Baik (Temuan Inspeksi):
              </div>
              <div className="mt-card-temuan-list">
                {record.temuan_list.map((item, idx) => (
                  <div key={idx} className="mt-card-temuan-item">
                    <div className="mt-temuan-info">
                      <span className="mt-temuan-var">{item.variabel_inspeksi}</span>
                      {item.catatan && <span className="mt-temuan-catatan">Catatan: {item.catatan}</span>}
                    </div>
                    {item.bukti_gambar && (
                      <div className="mt-temuan-img-wrap">
                        <img src={item.bukti_gambar} alt="Bukti Temuan" className="mt-card-img-thumb" style={{ height: '46px', width: '60px' }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-grid-2">
            <div className="mt-field">
              <label className="mt-label">TANGGAL MAINTENANCE</label>
              <input
                type="date"
                className="mt-input"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
              />
            </div>
            <div className="mt-field">
              <label className="mt-label">WAKTU MAINTENANCE</label>
              <input
                type="time"
                className="mt-input"
                value={waktu}
                onChange={(e) => setWaktu(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-field">
            <label className="mt-label">NAMA PETUGAS MAINTENANCE</label>
            <input
              type="text"
              className="mt-input"
              placeholder="Nama petugas..."
              value={petugas}
              onChange={(e) => setPetugas(e.target.value)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">TINDAKAN MAINTENANCE</label>
            <textarea
              className="mt-input mt-textarea"
              rows={3}
              placeholder="Jelaskan tindakan perbaikan yang dilakukan..."
              value={tindakan}
              onChange={(e) => setTindakan(e.target.value)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">FOTO BUKTI HASIL MAINTENANCE</label>
            {record.hasil_gambar && !file && (
              <div style={{ marginBottom: '0.4rem', fontSize: '0.8rem', color: '#10b981' }}>
                ✓ Bukti foto sudah tersedia (unggah baru jika ingin menggantinya)
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              className="mt-input"
              style={{ padding: '0.4rem' }}
              onChange={(e) => setFile(e.target.files[0] || null)}
            />
          </div>
          <div className="mt-field">
            <label className="mt-label">STATUS MAINTENANCE</label>
            <div className="mt-status-radio">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`mt-radio-btn ${status === s ? (s === 'Belum diperbaiki' ? 'active-belum' : 'active-sudah') : ''}`}
                  onClick={() => setStatus(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          {error && <div className="mt-modal-error">{error}</div>}
        </div>
        <div className="mt-modal-footer">
          <button className="mt-btn mt-btn-ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button className="mt-btn mt-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Confirm Delete ─── */
function ConfirmDeleteModal({ record, onConfirm, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const handleConfirm = async () => { setDeleting(true); await onConfirm(); setDeleting(false); };
  return (
    <div className="mt-modal-overlay" onClick={onClose}>
      <div className="mt-modal mt-modal-confirm" onClick={(e) => e.stopPropagation()}>
        <div className="mt-confirm-icon">🗑️</div>
        <h3 className="mt-confirm-title">Hapus Data Maintenance?</h3>
        <p className="mt-confirm-text">
          Hapus maintenance <strong>#{record.maintenance_id}</strong> untuk inspeksi #{record.inspeksi_id}?
          <br />Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="mt-modal-footer" style={{ justifyContent: 'center' }}>
          <button className="mt-btn mt-btn-ghost" onClick={onClose} disabled={deleting}>Batal</button>
          <button className="mt-btn mt-btn-danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Menghapus…' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export default function MaintenancePage() {
  const navigate = useNavigate();
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [inspeksiList, setInspeksiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);

  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || 'Pengguna';
  const currentUserId = user?.user_id || null;

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modal) setModal(null);
        else if (previewImage) setPreviewImage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, previewImage]);

  const userRole = (sessionStorage.getItem('userRole') || 'Inspector').toLowerCase();
  const handleSignOut = () => { logout(); navigate('/login'); };

  useEffect(() => {
    if (!(userRole.includes('user') || userRole.includes('inspector') || userRole.includes('inspektor') || userRole.includes('supervisor') || userRole.includes('master') || userRole.includes('admin'))) {
      navigate('/inspeksi', { replace: true });
    }
  }, [userRole, navigate]);



  /* ── Load Data ── */
  const loadData = async () => {
    setLoading(true);
    const [mRes, iRes] = await Promise.allSettled([
      fetch('/api/maintenance'),
      fetch('/api/inspeksi'),
    ]);
    if (mRes.status === 'fulfilled' && mRes.value.ok) {
      const j = await mRes.value.json();
      setMaintenanceList(j.data || []);
    }
    if (iRes.status === 'fulfilled' && iRes.value.ok) {
      const j = await iRes.value.json();
      setInspeksiList(j.data || []);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  /* ── Filter ── */
  const filtered = useMemo(() => {
    return maintenanceList.filter((m) => {
      const statusStr = m.status_maintenance || 'Belum diperbaiki';
      const isSudah = ['Sudah diperbaiki', 'Selesai'].includes(statusStr);
      const normalizedStatus = isSudah ? 'Sudah diperbaiki' : 'Belum diperbaiki';

      const matchStatus = filterStatus === 'ALL' || normalizedStatus === filterStatus;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        (m.tindakan_perbaikan || '').toLowerCase().includes(q) ||
        (m.nama_lokasi || '').toLowerCase().includes(q) ||
        (m.nama_petugas || m.nama_teknisi || '').toLowerCase().includes(q) ||
        String(m.inspeksi_id).includes(q);
      return matchStatus && matchSearch;
    });
  }, [maintenanceList, filterStatus, searchQuery]);

  /* ── Stats ── */
  const stats = useMemo(() => {
    let belum = 0;
    let sudah = 0;
    maintenanceList.forEach((m) => {
      const s = m.status_maintenance || '';
      if (['Sudah diperbaiki', 'Selesai'].includes(s)) {
        sudah += 1;
      } else {
        belum += 1;
      }
    });
    return {
      total: maintenanceList.length,
      belum,
      sudah
    };
  }, [maintenanceList]);

  /* ── CRUD ── */
  const handleAdd = async (formData, file) => {
    const res = await fetch('/api/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Gagal menambahkan data maintenance');

    if (file && json.maintenance_id) {
      const fd = new FormData();
      fd.append('file', file);
      const upRes = await fetch(`/api/maintenance/${json.maintenance_id}/upload_gambar`, {
        method: 'POST',
        body: fd,
      });
      if (!upRes.ok) {
        showToast('Data tersimpan tapi gagal mengunggah foto.', 'error');
      }
    }

    setModal(null);
    showToast('Data maintenance & bukti berhasil ditambahkan.');
    await loadData();
  };

  const handleUpdate = async (formData, file) => {
    const id = modal.data.maintenance_id;
    const res = await fetch(`/api/maintenance/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.detail || 'Gagal memperbarui data.');
    }

    if (file) {
      const fd = new FormData();
      fd.append('file', file);
      const upRes = await fetch(`/api/maintenance/${id}/upload_gambar`, {
        method: 'POST',
        body: fd,
      });
      if (!upRes.ok) {
        showToast('Data tersimpan tapi gagal memperbarui foto.', 'error');
      }
    }

    showToast('Data maintenance berhasil diperbarui.');
    setModal(null);
    await loadData();
  };

  const handleDelete = async () => {
    const id = modal.data.maintenance_id;
    const res = await fetch(`/api/maintenance/${id}`, { method: 'DELETE' });
    if (!res.ok) { const j = await res.json(); showToast(j.detail || 'Gagal menghapus.', 'error'); }
    else showToast(`Maintenance #${id} berhasil dihapus.`);
    setModal(null);
    await loadData();
  };

  const formatDate = (d) => {
    if (!d) return '—';
    try { return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch { return d; }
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
          <h1 className="ins-page-title">Maintenance</h1>
        </div>
        {/* ── Stats ── */}
        <div className="mt-stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)',marginBottom: '1rem' }}>
          <div className="mt-stat-card">
            <div className="mt-stat-num">{stats.total}</div>
            <div className="mt-stat-label">Total Maintenance</div>
          </div>
          <div className="mt-stat-card" style={{ borderTop: '4px solid #f97316' }}>
            <div className="mt-stat-num" style={{ color: '#c2410c' }}>{stats.belum}</div>
            <div className="mt-stat-label">Belum Diperbaiki</div>
          </div>
          <div className="mt-stat-card" style={{ borderTop: '4px solid #22c55e' }}>
            <div className="mt-stat-num" style={{ color: '#15803d' }}>{stats.sudah}</div>
            <div className="mt-stat-label">Sudah Diperbaiki</div>
          </div>
        </div>

        {/* ── Toolbar ── */}
        <div className="mt-toolbar">
          <div className="mt-search-wrap">
            <svg className="mt-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="mt-search-input"
              placeholder="Cari tindakan, lokasi, petugas…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="mt-filter-wrap">
            {['ALL', ...STATUS_OPTIONS].map((s) => (
              <button
                key={s}
                className={`mt-filter-btn ${filterStatus === s ? 'active' : ''}`}
                onClick={() => setFilterStatus(s)}
              >
                {s === 'ALL' ? 'Semua' : s}
              </button>
            ))}
          </div>
        </div>

        {/* ── List ── */}
        <div className="mt-list">
          {loading ? (
            <div className="mt-empty">
              <div className="mt-spinner" />
              <p>Memuat data maintenance…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-empty">
              <img src="/linear-icon-data-maintenance-computing-600nw-1118321501.webp" alt="" className="mt-empty-img" />
              <h3 className="mt-empty-title">{searchQuery || filterStatus !== 'ALL' ? 'Tidak Ditemukan' : 'Belum Ada Data Maintenance'}</h3>
              <p className="mt-empty-text">
                {searchQuery || filterStatus !== 'ALL'
                  ? 'Coba ubah filter atau kata kunci pencarian.'
                  : 'Daftar ini akan otomatis terisi apabila terdapat hasil inspeksi berstatus "Tidak Baik" dengan status awal "Belum diperbaiki".'}
              </p>
            </div>
          ) : (
            filtered.map((m) => {
              const statusLabel = ['Sudah diperbaiki', 'Selesai'].includes(m.status_maintenance) ? 'Sudah diperbaiki' : 'Belum diperbaiki';
              const badgeClass = statusLabel === 'Sudah diperbaiki' ? 'mt-pill-sudah' : 'mt-pill-belum';

              return (
                <div key={m.maintenance_id} className="mt-card">
                  {/* Card Header */}
                  <div className="mt-card-header">
                    <div className="mt-card-meta">
                      <span className="mt-card-id">#{m.maintenance_id}</span>
                      <div className="mt-card-info">
                        <div className="mt-card-title">
                          {JENIS_LABELS[m.jenis_inspeksi] || m.jenis_inspeksi || 'Inspeksi'} — Inspeksi #{m.inspeksi_id}
                        </div>
                        <div className="mt-card-sub">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="13" height="13">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                          </svg>
                          {m.nama_lokasi || `Lokasi #${m.lokasi_id || '—'}`}
                        </div>
                      </div>
                    </div>
                    <div className="mt-card-right">
                      <span className={`mt-status-pill ${badgeClass}`}>
                        {statusLabel}
                      </span>
                      <div className="mt-card-actions">
                        <button
                          className="mt-icon-btn mt-icon-btn-edit"
                          title="Edit Maintenance & Bukti"
                          onClick={() => setModal({ type: 'edit', data: m })}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button
                          className="mt-icon-btn mt-icon-btn-delete"
                          title="Hapus"
                          onClick={() => setModal({ type: 'delete', data: m })}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Card Body */}
                  <div className="mt-card-body">
                    {m.temuan_list && m.temuan_list.length > 0 && (
                      <div className="mt-card-temuan-box">
                        <div className="mt-card-temuan-title">
                          <svg viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" width="16" height="16" style={{ marginRight: '6px', verticalAlign: 'text-bottom' }}>
                            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                          Temuan Inspeksi (Variabel Tidak Baik)
                        </div>
                        <div className="mt-card-temuan-list">
                          {m.temuan_list.map((item, idx) => (
                            <div key={idx} className="mt-card-temuan-item">
                              <div className="mt-temuan-info">
                                <span className="mt-temuan-var">{item.variabel_inspeksi}</span>
                                {item.catatan && <span className="mt-temuan-catatan">Catatan: {item.catatan}</span>}
                              </div>
                              <div className="mt-temuan-img-wrap">
                                {item.bukti_gambar ? (
                                  <img
                                    src={item.bukti_gambar}
                                    alt="Bukti Temuan"
                                    className="mt-card-img-thumb"
                                    title="Klik untuk melihat foto temuan"
                                    onClick={() => setPreviewImage(item.bukti_gambar)}
                                  />
                                ) : (
                                  <span className="mt-card-no-img">Belum ada foto</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="mt-card-row">
                      <span className="mt-card-field-label">Tindakan Maintenance</span>
                      <span className="mt-card-field-val">{m.tindakan_perbaikan || '—'}</span>
                    </div>
                    <div className="mt-card-row-split">
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Tanggal & Waktu</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>
                          {formatDate(m.tanggal_perbaikan)}
                          {m.waktu_perbaikan ? ` (${m.waktu_perbaikan})` : ''}
                        </span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Petugas Maintenance</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>{m.nama_petugas || m.nama_teknisi || `User #${m.user_id}`}</span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Tgl Inspeksi</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>{formatDate(m.tanggal_inspeksi)}</span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Hasil Maintenance</span>
                        <div>
                          {m.hasil_gambar ? (
                            <img
                              src={m.hasil_gambar.startsWith('/static/') ? m.hasil_gambar : `/static/inspeksi_temuan/${m.hasil_gambar}`}
                              alt="Bukti Perbaikan"
                              className="mt-card-img-thumb"
                              title="Klik untuk melihat foto"
                              onClick={() => setPreviewImage(m.hasil_gambar.startsWith('/static/') ? m.hasil_gambar : `/static/inspeksi_temuan/${m.hasil_gambar}`)}
                            />
                          ) : (
                            <span className="mt-card-no-img">Belum ada foto</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* ── Modals ── */}
      {modal?.type === 'add' && (
        <AddMaintenanceModal
          inspeksiList={inspeksiList}
          currentUserId={currentUserId}
          userName={userName}
          onSave={handleAdd}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'edit' && (
        <EditStatusModal record={modal.data} onSave={handleUpdate} onClose={() => setModal(null)} userName={userName} />
      )}
      {modal?.type === 'delete' && (
        <ConfirmDeleteModal record={modal.data} onConfirm={handleDelete} onClose={() => setModal(null)} />
      )}

      {previewImage && (
        <div className="mt-modal-overlay" onClick={() => setPreviewImage(null)}>
          <div className="mt-modal" style={{ maxWidth: '700px', padding: '1rem', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="mt-modal-header" style={{ borderBottom: 'none', padding: '0 0 0.5rem' }}>
              <h3 className="mt-modal-title">Bukti Foto Hasil Maintenance</h3>
              <button className="mt-modal-close" onClick={() => setPreviewImage(null)}>✕</button>
            </div>
            <img src={previewImage} alt="Bukti Perbaikan" style={{ width: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: '8px' }} />
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div className={`mt-toast mt-toast-${toast.type}`}>
          {toast.type === 'success' ? '✓' : '✗'} {toast.msg}
        </div>
      )}
    </div>
  );
}


