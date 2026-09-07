import { useState, useEffect, useCallback, useContext, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  listPekerja, createPekerja, updatePekerja, deletePekerja,
  getAsal, getKaryawan, getVendor, getPekerjaan,
  downloadPekerjaTemplate, importPekerjaExcel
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
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const canSwitchModule = Boolean(user);

  // ── Data states ──
  const [pekerjaList, setPekerjaList] = useState([]);
  const [asalList, setAsalList] = useState([]);
  const [karyawanList, setKaryawanList] = useState([]);
  const [vendorList, setVendorList] = useState([]);
  const [pekerjaanList, setPekerjaanList] = useState([]);

  // ── UI states ──
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [toast, setToast] = useState(null);   // { msg, type }
  const [modal, setModal] = useState(false);  // tambah/edit
  const [editId, setEditId] = useState(null);   // null = add, id = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [delTarget, setDelTarget] = useState(null);   // pekerja obj for confirm delete
  const [viewTarget, setViewTarget] = useState(null); // pekerja obj for view detail

  // ── Import Excel states ──
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // ── Auth guard ──
  // Removed custom Auth guard, handled by ProtectedRoute


  // ── Debounce search ──
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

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

  const searchInputRef = useRef(null);

  // ── Keyboard Accessibility ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. Clear search and blur if in search box
      if (e.target === searchInputRef.current && e.key === 'Escape') {
        setSearch('');
        searchInputRef.current?.blur();
        return;
      }

      // 2. Global search shortcut '/' or 'Ctrl+K'
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !modal && !delTarget && !viewTarget && !importModal) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // 3. Escape key
      if (e.key === 'Escape') {
        if (importModal) {
          if (!importing) closeImportModal();
        } else if (modal) closeModal();
        else if (delTarget) setDelTarget(null);
        else if (viewTarget) setViewTarget(null);
        else if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
          navigate('/fittowork');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, delTarget, viewTarget, importModal, importing, navigate]);

  // Autofocus first editable field when modal opens
  useEffect(() => {
    if (modal) {
      setTimeout(() => {
        const firstInput = document.querySelector('.dp-modal input[name="nama_pekerja"]');
        firstInput?.focus();
      }, 50);
    }
  }, [modal]);

  // Smart Form KeyDown: Enter moves down to next input field, Ctrl+Enter submits
  const handleFormKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSave(e);
      return;
    }

    if (e.key === 'Enter') {
      const target = e.target;
      const formEl = target.form || target.closest('form') || target.closest('.dp-modal-body');
      if (!formEl) return;

      if (target.tagName === 'TEXTAREA' && e.shiftKey) return;
      if (target.type === 'submit') return;

      e.preventDefault();

      const elements = Array.from(
        formEl.querySelectorAll('input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]), button.dp-btn-save')
      );

      const currentIndex = elements.indexOf(target);
      if (currentIndex > -1 && currentIndex < elements.length - 1) {
        elements[currentIndex + 1]?.focus();
      } else if (currentIndex === elements.length - 1) {
        handleSave(e);
      }
    }
  };

  // ── Toast helper ──
  const showToast = (msg, type = 'success') => setToast({ msg, type });

  // ── Filtered list ──
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return pekerjaList;
    return pekerjaList.filter(p =>
      p.nama_pekerja?.toLowerCase().includes(q) ||
      p.area_kerja?.toLowerCase().includes(q) ||
      p.nama_pekerjaan?.toLowerCase().includes(q)
    );
  }, [pekerjaList, debouncedSearch]);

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

  // ── Import Excel Handlers ──
  const closeImportModal = () => {
    if (importing) return;
    setImportModal(false);
    setImportFile(null);
    setImportResult(null);
    setDragActive(false);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await downloadPekerjaTemplate();
      showToast('Template Excel berhasil diunduh.');
    } catch (err) {
      showToast(err.message || 'Gagal mengunduh template.', 'error');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImportFile(file);
      setImportResult(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setImportFile(file);
      setImportResult(null);
    }
  };

  const handleImportSubmit = async () => {
    if (!importFile) return;
    setImporting(true);
    try {
      const res = await importPekerjaExcel(importFile);
      setImportResult(res);
      showToast(`Berhasil mengimpor ${res.count || 0} pekerja.`);
      loadPekerja();
      if (!res.errors || res.errors.length === 0) {
        setTimeout(() => {
          closeImportModal();
        }, 1200);
      }
    } catch (err) {
      showToast(err.message || 'Gagal mengimpor file Excel.', 'error');
      setImportResult({ count: 0, errors: [err.message] });
    } finally {
      setImporting(false);
    }
  };

  // ─────────────────────────────────────────────────────
  return (
    <div className="dp-root">

      {/* ── Toast ── */}
      {toast && (
        <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />
      )}

      {/* ── Header ── */}
      <header className="dp-header">
        <div className="app-header-brand-wrap">
          <img src="/sinarmas_logo_head.webp" alt="Sinarmas" className="header-brand-logo" />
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
      </header>

      {/* ── Main ── */}
      <main className="dp-main">
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate('/fittowork')} title="Kembali ke Dashboard Fit to Work">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Kembali</span>
            </button>
            <div className="app-subpage-divider"></div>
            <div>
              <span className="app-subpage-breadcrumb">Fit to Work</span>
              <h1 className="dp-page-title" style={{ margin: 0 }}>Data Pekerja</h1>
            </div>
          </div>

          <div className="app-subpage-actions">
            <button
              id="import-excel-btn"
              className="dp-import-btn"
              onClick={() => { setImportModal(true); setImportResult(null); }}
              title="Import data pekerja dari file Excel (.xlsx, .csv)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="8" y1="13" x2="16" y2="13"></line>
                <line x1="8" y1="17" x2="16" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
              <span>Import Excel</span>
            </button>
            <button id="tambah-pekerja-btn" className="dp-add-btn" onClick={openAdd}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Tambah Pekerja
            </button>
          </div>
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
              ref={searchInputRef}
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

            <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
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

      {/* ══ Modal Import Excel ══ */}
      {importModal && (
        <div className="dp-overlay" onClick={e => { if (e.target === e.currentTarget && !importing) closeImportModal(); }}>
          <div className="dp-modal dp-modal-import">
            <div className="dp-modal-header">
              <div className="dp-modal-title-with-icon">
                <div className="dp-modal-header-badge excel">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="8" y1="13" x2="16" y2="13"></line>
                    <line x1="8" y1="17" x2="16" y2="17"></line>
                    <polyline points="10 9 9 9 8 9"></polyline>
                  </svg>
                </div>
                <div>
                  <h2 className="dp-modal-title">Import Data Pekerja Excel</h2>
                  <p className="dp-modal-subtitle">Unggah file spreadsheet untuk menambahkan banyak pekerja sekaligus secara otomatis.</p>
                </div>
              </div>
              <button className="dp-modal-close" onClick={closeImportModal} disabled={importing}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="dp-modal-body">
              {/* Template Download Card */}
              <div className="dp-import-template-box">
                <div className="dp-import-template-info">
                  <div className="dp-excel-icon-circle">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="7 10 12 15 17 10"></polyline>
                      <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                  </div>
                  <div>
                    <strong className="dp-import-template-title">Gunakan Template Resmi (.xlsx)</strong>
                    <p className="dp-import-template-desc">Template telah diformat dengan kolom standar (Nama, Umur, Asal, Tipe Karyawan, Vendor, Pekerjaan, Area, Safety) serta contoh pengisian.</p>
                  </div>
                </div>
                <button
                  id="download-template-btn"
                  type="button"
                  className="dp-btn-download-template"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                >
                  {downloadingTemplate ? (
                    <span>Mengunduh…</span>
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                      <span>Unduh Template</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dropzone */}
              <div
                className={`dp-dropzone ${dragActive ? 'active' : ''} ${importFile ? 'has-file' : ''}`}
                onDragEnter={handleDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => document.getElementById('excel-file-input')?.click()}
              >
                <input
                  id="excel-file-input"
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />

                {!importFile ? (
                  <div className="dp-dropzone-empty">
                    <div className="dp-dropzone-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
                        <path d="M12 12v9" />
                        <path d="m16 16-4-4-4 4" />
                      </svg>
                    </div>
                    <span className="dp-dropzone-prompt">
                      <strong>Klik untuk memilih file</strong> atau seret file Excel ke sini
                    </span>
                    <span className="dp-dropzone-hint">Mendukung format Microsoft Excel (.xlsx), .xls, atau .csv</span>
                  </div>
                ) : (
                  <div className="dp-dropzone-selected" onClick={e => e.stopPropagation()}>
                    <div className="dp-file-badge">
                      <div className="dp-file-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                          <polyline points="14 2 14 8 20 8"></polyline>
                        </svg>
                      </div>
                      <div className="dp-file-meta">
                        <span className="dp-file-name">{importFile.name}</span>
                        <span className="dp-file-size">{(importFile.size / 1024).toFixed(1)} KB</span>
                      </div>
                      <button
                        type="button"
                        className="dp-file-remove-btn"
                        onClick={(e) => { e.stopPropagation(); setImportFile(null); setImportResult(null); }}
                        title="Hapus file terpilih"
                      >
                        &times;
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Result / Notice */}
              {importResult && (
                <div className={`dp-import-result ${importResult.errors?.length ? 'warning' : 'success'}`}>
                  <div className="dp-result-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {importResult.count > 0 ? (
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />
                      ) : (
                        <circle cx="12" cy="12" r="10" />
                      )}
                    </svg>
                    <span>{importResult.message || `Berhasil mengimpor ${importResult.count} pekerja.`}</span>
                  </div>
                  {importResult.errors?.length > 0 && (
                    <ul className="dp-result-errors">
                      {importResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Quick Guide Pills */}
              <div className="dp-import-guide">
                <span className="dp-guide-title">Panduan Kolom Template:</span>
                <div className="dp-guide-pills">
                  <span className="dp-pill required">Nama Pekerja (Wajib)</span>
                  <span className="dp-pill">Umur</span>
                  <span className="dp-pill">Asal</span>
                  <span className="dp-pill">Tipe Karyawan</span>
                  <span className="dp-pill">Nama Vendor</span>
                  <span className="dp-pill">Jenis Pekerjaan</span>
                  <span className="dp-pill">Nama Pekerjaan</span>
                  <span className="dp-pill">Deskripsi</span>
                  <span className="dp-pill">Area Kerja</span>
                  <span className="dp-pill">Nama Safety</span>
                </div>
              </div>
            </div>

            <div className="dp-modal-footer">
              <button
                type="button"
                className="dp-btn-cancel"
                onClick={closeImportModal}
                disabled={importing}
              >
                Tutup
              </button>
              <button
                id="submit-import-btn"
                type="button"
                className="dp-btn-save dp-btn-submit-import"
                onClick={handleImportSubmit}
                disabled={!importFile || importing}
              >
                {importing ? (
                  <>
                    <span className="dp-spinner"></span>
                    <span>Mengimpor…</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="17 8 12 3 7 8"></polyline>
                      <line x1="12" y1="3" x2="12" y2="15"></line>
                    </svg>
                    <span>Mulai Import</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
