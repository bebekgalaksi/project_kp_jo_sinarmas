import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './DataLokasiPage.css';

/* â”€â”€â”€ Modal Tambah / Edit Lokasi â”€â”€â”€ */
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
          <button className="dl-modal-close" onClick={onClose}>âœ•</button>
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
            <span className="dl-hint">Opsional â€” kode referensi lokasi (mis. SBY_EL_, SBY_SS, SBY_SK_)</span>
          </div>
          {error && <div className="dl-modal-error">{error}</div>}
        </div>
        <div className="dl-modal-footer">
          <button className="dl-btn dl-btn-ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button className="dl-btn dl-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpanâ€¦' : (mode === 'edit' ? 'Simpan Perubahan' : 'Tambah Lokasi')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Confirm Delete Modal â”€â”€â”€ */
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
        <div className="dl-confirm-icon">ðŸ—‘ï¸</div>
        <h3 className="dl-confirm-title">Hapus Lokasi?</h3>
        <p className="dl-confirm-text">
          Anda akan menghapus lokasi <strong>"{lokasi.nama_lokasi}"</strong>.<br />
          Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="dl-modal-footer">
          <button className="dl-btn dl-btn-ghost" onClick={onClose} disabled={deleting}>Batal</button>
          <button className="dl-btn dl-btn-danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Menghapusâ€¦' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Main Page â”€â”€â”€ */
export default function DataLokasiPage() {
  const navigate = useNavigate();
  const [lokasiList, setLokasiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modal, setModal] = useState(null); // { type: 'add' | 'edit' | 'delete', data? }
  const [toast, setToast] = useState(null); // { msg, type: 'success' | 'error' }

  const userName = sessionStorage.getItem('userName') || 'Pengguna';
  const userRole = (sessionStorage.getItem('userRole') || 'Inspector').toLowerCase();

  useEffect(() => {
    if (!(userRole.includes('supervisor') || userRole.includes('inspector') || userRole.includes('inspektor') || userRole.includes('master') || userRole.includes('admin'))) {
      navigate('/inspeksi', { replace: true });
    }
  }, [userRole, navigate]);

  /* â”€â”€ Load Data â”€â”€ */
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

  /* â”€â”€ Toast helper â”€â”€ */
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  /* â”€â”€ Filter â”€â”€ */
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

  /* â”€â”€ CRUD Handlers â”€â”€ */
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
    <div className="dl-root">
      {/* â”€â”€ Header â”€â”€ */}
      <header className="hi-header">
        <button className="hi-back-btn" onClick={() => navigate('/inspeksi')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 5 5 12 12 19" />
          </svg>
          Kembali
        </button>
        <div className="dl-header-center">
          <h1 className="hi-header-title">Data Lokasi</h1>
        </div>
        <span className="hi-brand">SINARMAS</span>
      </header>

      {/* â”€â”€ Main Content â”€â”€ */}
      <main className="dl-main">
        {/* â”€â”€ Toolbar â”€â”€ */}
        <div className="dl-toolbar">
          <div className="dl-search-wrap">
            <svg className="dl-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="dl-search-input"
              placeholder="Cari nama lokasi atau IDâ€¦"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            className="dl-btn dl-btn-primary dl-add-btn"
            onClick={() => setModal({ type: 'add' })}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Tambah Lokasi
          </button>
        </div>

        {/* â”€â”€ Stats Bar â”€â”€ */}
        <div className="dl-stat-bar">
          <div className="dl-stat">
            <span className="dl-stat-num">{lokasiList.length}</span>
            <span className="dl-stat-label">Total Lokasi</span>
          </div>
          <div className="dl-stat-divider" />
          <div className="dl-stat">
            <span className="dl-stat-num">{filtered.length}</span>
            <span className="dl-stat-label">Ditampilkan</span>
          </div>
        </div>

        {/* â”€â”€ Table / List â”€â”€ */}
        <div className="dl-table-wrap">
          {loading ? (
            <div className="dl-empty">
              <div className="dl-spinner" />
              <p>Memuat data lokasiâ€¦</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="dl-empty">
              <img src="/lokasi-logo-red-map-location-icon-map-png-0.png" alt="Tidak ada lokasi" className="dl-empty-img" />
              <h3 className="dl-empty-title">{searchQuery ? 'Tidak Ditemukan' : 'Belum Ada Lokasi'}</h3>
              <p className="dl-empty-text">
                {searchQuery
                  ? `Tidak ada lokasi yang cocok dengan "${searchQuery}".`
                  : 'Klik tombol Tambah Lokasi untuk menambahkan lokasi baru.'}
              </p>
              {!searchQuery && (
                <button className="dl-btn dl-btn-primary" onClick={() => setModal({ type: 'add' })}>
                  + Tambah Lokasi Pertama
                </button>
              )}
            </div>
          ) : (
            <table className="dl-table">
              <thead>
                <tr>
                  <th className="dl-th dl-th-id">ID</th>
                  <th className="dl-th">Nama Lokasi</th>
                  <th className="dl-th dl-th-area">Kode / ID Lokasi</th>
                  <th className="dl-th dl-th-action">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lokasi, idx) => (
                  <tr key={lokasi.lokasi_id} className={`dl-tr ${idx % 2 === 0 ? 'dl-tr-even' : ''}`}>
                    <td className="dl-td dl-td-id">
                      <span className="dl-id-badge">#{lokasi.lokasi_id}</span>
                    </td>
                    <td className="dl-td dl-td-name">
                      <div className="dl-lokasi-name">
                        <div className="dl-lokasi-icon">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </div>
                        <span>{lokasi.nama_lokasi}</span>
                      </div>
                    </td>
                    <td className="dl-td dl-td-area">
                      <span className="dl-area-tag">{lokasi.id_lokasi || 'â€”'}</span>
                    </td>
                    <td className="dl-td dl-td-action">
                      <div className="dl-action-btns">
                        <button
                          className="dl-icon-btn dl-icon-btn-edit"
                          title="Edit lokasi"
                          onClick={() => setModal({ type: 'edit', data: lokasi })}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button
                          className="dl-icon-btn dl-icon-btn-delete"
                          title="Hapus lokasi"
                          onClick={() => setModal({ type: 'delete', data: lokasi })}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* â”€â”€ Modals â”€â”€ */}
      {modal?.type === 'add' && (
        <LokasiModal mode="add" onSave={handleAdd} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'edit' && (
        <LokasiModal mode="edit" initialData={modal.data} onSave={handleEdit} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal lokasi={modal.data} onConfirm={handleDelete} onClose={() => setModal(null)} />
      )}

      {/* â”€â”€ Toast â”€â”€ */}
      {toast && (
        <div className={`dl-toast dl-toast-${toast.type}`}>
          {toast.type === 'success' ? 'âœ“' : 'âœ—'} {toast.msg}
        </div>
      )}
    </div>
  );
}

