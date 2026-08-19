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

/* â”€â”€â”€ Add Maintenance Modal â”€â”€â”€ */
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
          <button className="mt-modal-close" onClick={onClose}>âœ•</button>
        </div>
        <div className="mt-modal-body">
          <div className="mt-field">
            <label className="mt-label">ID INSPEKSI <span className="mt-required">*</span></label>
            <select
              className="mt-input"
              value={form.inspeksi_id}
              onChange={(e) => handleChange('inspeksi_id', e.target.value)}
            >
              <option value="">â€” Pilih Inspeksi â€”</option>
              {inspeksiList.map((ins) => (
                <option key={ins.inspeksi_id} value={ins.inspeksi_id}>
                  #{ins.inspeksi_id} â€” {JENIS_LABELS[ins.jenis_inspeksi] || ins.jenis_inspeksi} | {ins.nama_lokasi || `Lokasi #${ins.lokasi_id}`} ({ins.tanggal}) [{ins.status_inspeksi}]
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
              placeholder="Deskripsikan tindakan perbaikan yang dilakukanâ€¦"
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
            {saving ? 'Menyimpanâ€¦' : 'Tambah Maintenance'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Edit Status Modal â”€â”€â”€ */
function EditStatusModal({ record, onSave, onClose }) {
  const [status, setStatus] = useState(record.status_maintenance || 'Belum diperbaiki');
  const [tindakan, setTindakan] = useState(record.tindakan_perbaikan || record.tindakan_maintenance || '');
  const [tanggal, setTanggal] = useState(record.tanggal_perbaikan || record.tanggal_maintenance || new Date().toISOString().split('T')[0]);
  const [waktu, setWaktu] = useState(record.waktu_perbaikan || record.waktu_maintenance || new Date().toTimeString().slice(0, 5));
  const [petugas, setPetugas] = useState(record.nama_petugas || record.nama_petugas_maintenance || userName || '');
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
          <button className="mt-modal-close" onClick={onClose}>âœ•</button>
        </div>
        <div className="mt-modal-body">
          {record.temuan_list && record.temuan_list.length > 0 && (
            <div className="mt-card-temuan-box" style={{ marginBottom: '0.75rem' }}>
              <div className="mt-card-temuan-title">
                âš ï¸ Variabel Tidak Baik (Temuan Inspeksi):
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
            {record.hasil_maintenance_gambar && !file && (
              <div style={{ marginBottom: '0.4rem', fontSize: '0.8rem', color: '#10b981' }}>
                âœ“ Bukti foto sudah tersedia (unggah baru jika ingin menggantinya)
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
            {saving ? 'Menyimpanâ€¦' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Confirm Delete â”€â”€â”€ */
function ConfirmDeleteModal({ record, onConfirm, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const handleConfirm = async () => { setDeleting(true); await onConfirm(); setDeleting(false); };
  return (
    <div className="mt-modal-overlay" onClick={onClose}>
      <div className="mt-modal mt-modal-confirm" onClick={(e) => e.stopPropagation()}>
        <div className="mt-confirm-icon">ðŸ—‘ï¸</div>
        <h3 className="mt-confirm-title">Hapus Data Maintenance?</h3>
        <p className="mt-confirm-text">
          Hapus maintenance <strong>#{record.maintenance_id}</strong> untuk inspeksi #{record.inspeksi_id}?
          <br />Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="mt-modal-footer" style={{ justifyContent: 'center' }}>
          <button className="mt-btn mt-btn-ghost" onClick={onClose} disabled={deleting}>Batal</button>
          <button className="mt-btn mt-btn-danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Menghapusâ€¦' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Main Page â”€â”€â”€ */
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

  const userName = sessionStorage.getItem('userName') || 'Pengguna';
  const userRole = (sessionStorage.getItem('userRole') || 'Inspector').toLowerCase();

  useEffect(() => {
    if (!(userRole.includes('user') || userRole.includes('inspector') || userRole.includes('inspektor') || userRole.includes('supervisor') || userRole.includes('master') || userRole.includes('admin'))) {
      navigate('/inspeksi', { replace: true });
    }
  }, [userRole, navigate]);

  const currentUserId = 1;

  /* â”€â”€ Load Data â”€â”€ */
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

  /* â”€â”€ Filter â”€â”€ */
  const filtered = useMemo(() => {
    return maintenanceList.filter((m) => {
      const statusStr = m.status_maintenance || 'Belum diperbaiki';
      const isSudah = ['Sudah diperbaiki', 'Selesai'].includes(statusStr);
      const normalizedStatus = isSudah ? 'Sudah diperbaiki' : 'Belum diperbaiki';

      const matchStatus = filterStatus === 'ALL' || normalizedStatus === filterStatus;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        (m.tindakan_perbaikan || m.tindakan_maintenance || '').toLowerCase().includes(q) ||
        (m.nama_lokasi || '').toLowerCase().includes(q) ||
        (m.nama_petugas_maintenance || m.nama_teknisi || '').toLowerCase().includes(q) ||
        String(m.inspeksi_id).includes(q);
      return matchStatus && matchSearch;
    });
  }, [maintenanceList, filterStatus, searchQuery]);

  /* â”€â”€ Stats â”€â”€ */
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

  /* â”€â”€ CRUD â”€â”€ */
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
    if (!d) return 'â€”';
    try { return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch { return d; }
  };

  return (
    <div className="mt-root">
      {/* â”€â”€ Header â”€â”€ */}
      <header className="hi-header">
        <button className="hi-back-btn" onClick={() => navigate('/inspeksi')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 5 5 12 12 19" />
          </svg>
          Kembali
        </button>
        <div className="mt-header-center">
          <h1 className="mt-header-title">Maintenance</h1>
        </div>
        <span className="hi-brand">SINARMAS</span>
      </header>

      <main className="mt-main">
        {/* â”€â”€ Stats â”€â”€ */}
        <div className="mt-stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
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

        {/* â”€â”€ Toolbar â”€â”€ */}
        <div className="mt-toolbar">
          <div className="mt-search-wrap">
            <svg className="mt-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="mt-search-input"
              placeholder="Cari tindakan, lokasi, petugasâ€¦"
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

        {/* â”€â”€ List â”€â”€ */}
        <div className="mt-list">
          {loading ? (
            <div className="mt-empty">
              <div className="mt-spinner" />
              <p>Memuat data maintenanceâ€¦</p>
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
                          {JENIS_LABELS[m.jenis_inspeksi] || m.jenis_inspeksi || 'Inspeksi'} â€” Inspeksi #{m.inspeksi_id}
                        </div>
                        <div className="mt-card-sub">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="13" height="13">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                          </svg>
                          {m.nama_lokasi || `Lokasi #${m.lokasi_id || 'â€”'}`}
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
                      <span className="mt-card-field-val">{m.tindakan_perbaikan || m.tindakan_maintenance || 'â€”'}</span>
                    </div>
                    <div className="mt-card-row-split">
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Tanggal & Waktu</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>
                          {formatDate(m.tanggal_perbaikan || m.tanggal_maintenance)}
                          {m.waktu_perbaikan || m.waktu_maintenance ? ` (${m.waktu_perbaikan || m.waktu_maintenance})` : ''}
                        </span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Petugas Maintenance</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>{m.nama_petugas_maintenance || m.nama_teknisi || `User #${m.user_id}`}</span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Tgl Inspeksi</span>
                        <span className="mt-card-field-val" style={{ display: 'block' }}>{formatDate(m.tanggal_inspeksi)}</span>
                      </div>
                      <div className="mt-card-row">
                        <span className="mt-card-field-label">Hasil Maintenance</span>
                        <div>
                          {m.hasil_maintenance_gambar ? (
                            <img
                              src={m.hasil_maintenance_gambar}
                              alt="Bukti Perbaikan"
                              className="mt-card-img-thumb"
                              title="Klik untuk melihat foto"
                              onClick={() => setPreviewImage(m.hasil_maintenance_gambar)}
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

      {/* â”€â”€ Modals â”€â”€ */}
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
        <EditStatusModal record={modal.data} onSave={handleUpdate} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'delete' && (
        <ConfirmDeleteModal record={modal.data} onConfirm={handleDelete} onClose={() => setModal(null)} />
      )}

      {previewImage && (
        <div className="mt-modal-overlay" onClick={() => setPreviewImage(null)}>
          <div className="mt-modal" style={{ maxWidth: '700px', padding: '1rem', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="mt-modal-header" style={{ borderBottom: 'none', padding: '0 0 0.5rem' }}>
              <h3 className="mt-modal-title">Bukti Foto Hasil Maintenance</h3>
              <button className="mt-modal-close" onClick={() => setPreviewImage(null)}>âœ•</button>
            </div>
            <img src={previewImage} alt="Bukti Perbaikan" style={{ width: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: '8px' }} />
          </div>
        </div>
      )}

      {/* â”€â”€ Toast â”€â”€ */}
      {toast && (
        <div className={`mt-toast mt-toast-${toast.type}`}>
          {toast.type === 'success' ? 'âœ“' : 'âœ—'} {toast.msg}
        </div>
      )}
    </div>
  );
}


