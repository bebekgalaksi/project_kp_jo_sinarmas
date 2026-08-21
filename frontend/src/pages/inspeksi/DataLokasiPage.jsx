import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './InspeksiShared.css';
import './DataLokasiPage.css';

/* ─── Modal Tambah / Edit Lokasi ─── */
function LokasiModal({ mode, initialData, onSave, onClose }) {
  const [namaLokasi, setNamaLokasi] = useState(initialData?.nama_lokasi || '');
  const [idLokasi, setIdLokasi] = useState(initialData?.id_lokasi !== undefined && initialData?.id_lokasi !== null && str_val(initialData.id_lokasi) !== '0' ? String(initialData.id_lokasi) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function str_val(val) { return String(val); }

  const handleSave = async () => {
    if (!namaLokasi.trim()) { setError('Nama lokasi wajib diisi.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({ nama_lokasi: namaLokasi.trim(), id_lokasi: String(idLokasi || '').trim() || '0' });
    } catch (e) {
      setError(e.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dl-modal-overlay" onClick={onClose}>
      <div className="dl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dl-modal-header">
          <h3 className="dl-modal-title">{mode === 'edit' ? 'Edit Lokasi' : 'Tambah Lokasi Baru'}</h3>
          <button className="dl-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="dl-modal-body">
          <div className="dl-field">
            <label className="dl-label">NAMA LOKASI <span className="dl-required">*</span></label>
            <input
              type="text"
              className="dl-input"
              placeholder="Contoh: Gedung A - Lantai 2, Area Produksi"
              value={namaLokasi}
              onChange={(e) => { setNamaLokasi(e.target.value); setError(''); }}
              autoFocus
            />
          </div>
          <div className="dl-field">
            <label className="dl-label">KODE / ID LOKASI</label>
            <input
              type="text"
              className="dl-input"
              placeholder="Contoh: SBY_EL_01, SBY_SS_01, SBY_SK_01"
              value={idLokasi}
              onChange={(e) => setIdLokasi(e.target.value)}
            />
            <span className="dl-hint">Opsional — kode referensi lokasi (mis. SBY_EL_, SBY_SS, SBY_SK_)</span>
          </div>
          {error && <div className="dl-modal-error">{error}</div>}
        </div>
        <div className="dl-modal-footer">
          <button className="dl-btn dl-btn-ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button className="dl-btn dl-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan…' : (mode === 'edit' ? 'Simpan Perubahan' : 'Tambah Lokasi')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Confirm Delete Modal ─── */
function ConfirmModal({ lokasi, onConfirm, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const handleConfirm = async () => {
    setDeleting(true);
    await onConfirm();
    setDeleting(false);
  };
  return (
    <div className="dl-modal-overlay" onClick={onClose}>
      <div className="dl-modal dl-modal-confirm" onClick={(e) => e.stopPropagation()}>
        <div className="dl-confirm-icon">🗑️</div>
        <h3 className="dl-confirm-title">Hapus Lokasi?</h3>
        <p className="dl-confirm-text">
          Anda akan menghapus lokasi <strong>"{lokasi.nama_lokasi}"</strong>.<br />
          Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="dl-modal-footer">
          <button className="dl-btn dl-btn-ghost" onClick={onClose} disabled={deleting}>Batal</button>
          <button className="dl-btn dl-btn-danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Menghapus…' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
function str_val(val) { return String(val); }

export default function DataLokasiPage() {
  const navigate = useNavigate();
  const [lokasiList, setLokasiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modal, setModal] = useState(null); // { type: 'add' | 'edit' | 'delete', data? }
  const [toast, setToast] = useState(null); // { msg, type: 'success' | 'error' }

  const { user, logout } = useContext(AuthContext);
  const userName = user?.nama_lengkap || 'Pengguna';
  const userRole = (sessionStorage.getItem('userRole') || 'Inspector').toLowerCase();

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal]);

  const handleSignOut = () => { logout(); navigate('/login'); };

  useEffect(() => {
    if (!(userRole.includes('supervisor') || userRole.includes('inspector') || userRole.includes('inspektor') || userRole.includes('master') || userRole.includes('admin'))) {
      navigate('/inspeksi', { replace: true });
    }
  }, [userRole, navigate]);

  /* ── Load Data ── */
  const loadLokasi = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/lokasi');
      const json = await res.json();
      if (res.ok) {
        setLokasiList(Array.isArray(json) ? json : (json.data || []));
      } else {
        setLokasiList([]);
      }
    } catch {
      setLokasiList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLokasi(); }, []);

  /* ── Toast helper ── */
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  /* ── Filter ── */
  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return lokasiList;
    const q = searchQuery.toLowerCase();
    return lokasiList.filter(
      (l) =>
        (l.nama_lokasi || '').toLowerCase().includes(q) ||
        String(l.lokasi_id).includes(q) ||
        String(l.id_lokasi || '').toLowerCase().includes(q)
    );
  }, [lokasiList, searchQuery]);

  /* ── CRUD Handlers ── */
  const handleAdd = async (formData) => {
    const res = await fetch('/api/lokasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Gagal menambahkan lokasi');
    setModal(null);
    showToast(`Lokasi "${formData.nama_lokasi}" berhasil ditambahkan.`);
    await loadLokasi();
  };

  const handleEdit = async (formData) => {
    const { lokasi_id } = modal.data;
    const res = await fetch(`/api/lokasi/${lokasi_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Gagal memperbarui lokasi');
    setModal(null);
    showToast(`Lokasi berhasil diperbarui.`);
    await loadLokasi();
  };

  const handleDelete = async () => {
    const { lokasi_id, nama_lokasi } = modal.data;
    const res = await fetch(`/api/lokasi/${lokasi_id}`, { method: 'DELETE' });
    if (!res.ok) {
      const json = await res.json();
      showToast(json.detail || 'Gagal menghapus lokasi.', 'error');
    } else {
      showToast(`Lokasi "${nama_lokasi}" berhasil dihapus.`);
    }
    setModal(null);
    await loadLokasi();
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
          <h1 className="ins-page-title">Data Lokasi</h1>
          {userRole !== 'inspector' && (
            <button id="tambah-lokasi-btn" className="ins-add-btn" onClick={() => setModal({ type: 'add' })}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Tambah Lokasi
            </button>
          )}
        </div>

        {/* Stats */}
        <div className="ins-stats">
          <div className="ins-stat-card orange">
            <span className="ins-stat-label">TOTAL LOKASI</span>
            <span className="ins-stat-value">{lokasiList.length}</span>
          </div>
          <div className="ins-stat-card">
            <span className="ins-stat-label">DITAMPILKAN</span>
            <span className="ins-stat-value">{filtered.length}</span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="ins-toolbar">
          <div className="ins-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="ins-search"
              type="text"
              placeholder="Cari nama lokasi atau ID..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="ins-table-wrap">
          {loading ? (
            <div className="ins-loading">Memuat data...</div>
          ) : filtered.length === 0 ? (
            <div className="ins-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
              {searchQuery ? 'Tidak ada lokasi yang cocok.' : 'Belum ada data lokasi.'}
            </div>
          ) : (
            <div className="ins-table-scroll">
              <table className="ins-table">
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>NO</th>
                    <th style={{ width: '150px' }}>ID LOKASI</th>
                    <th>NAMA LOKASI</th>
                    {userRole !== 'inspector' && <th style={{ width: '120px', textAlign: 'center' }}>AKSI</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item, idx) => (
                    <tr key={item.lokasi_id} className="ins-clickable-row">
                      <td style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{idx + 1}</td>
                      <td>{str_val(item.id_lokasi) === '0' || !item.id_lokasi ? '—' : item.id_lokasi}</td>
                      <td style={{ fontWeight: 600 }}>{item.nama_lokasi}</td>
                      {userRole !== 'inspector' && (
                        <td>
                          <div className="ins-action-btns" style={{ justifyContent: 'center' }}>
                            <button
                              className="ins-btn-edit"
                              title="Edit"
                              onClick={(e) => { e.stopPropagation(); setModal({ type: 'edit', data: item }); }}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                            </button>
                            <button
                              className="ins-btn-delete"
                              title="Hapus"
                              onClick={(e) => { e.stopPropagation(); setModal({ type: 'delete', data: item }); }}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14H6L5 6" />
                                <path d="M10 11v6" /><path d="M14 11v6" />
                                <path d="M9 6V4h6v2" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ── Modals ── */}
      {modal?.type === 'add' && (
        <LokasiModal mode="add" onSave={handleAdd} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'edit' && (
        <LokasiModal mode="edit" initialData={modal.data} onSave={handleEdit} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal lokasi={modal.data} onConfirm={handleDelete} onClose={() => setModal(null)} />
      )}

      {/* ── Toast ── */}
      {toast && (
        <div className={`dl-toast dl-toast-${toast.type}`}>
          {toast.type === 'success' ? '✓' : '✗'} {toast.msg}
        </div>
      )}
    </div>
  );
}

