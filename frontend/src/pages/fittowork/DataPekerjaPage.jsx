import { useState, useEffect, useCallback, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  listPekerja, createPekerja, updatePekerja, deletePekerja,
  getAllLookups,
  downloadTemplatePekerja, importPekerja,
  listMasterVendors, listMasterKaryawan,
  createVendor, updateVendor, deleteVendor,
  createKaryawan, updateKaryawan, deleteKaryawan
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
  tanggal_lahir: '',
  asal_id: '',
  karyawan_id: '',
  vendor_id: '',
  pekerjaan_id: '',
  nama_pekerjaan: '',
  area_kerja: '',
  nama_safety: '',
  nama_safety_vendor: '',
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
  const [safetyUsersList, setSafetyUsersList] = useState([]);
  const [areaKerjaList, setAreaKerjaList] = useState([
    'Boiler', 'Turbin', 'Workshop', 'Gudang', 'Kantor',
    'WTP / Water Treatment', 'Coal Handling', 'Dermaga / Jetty', 'Laboratorium'
  ]);

  // ── UI states ──
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [total, setTotal] = useState(0);
  const [toast, setToast] = useState(null);   // { msg, type }
  const [modal, setModal] = useState(false);  // tambah/edit
  const [editId, setEditId] = useState(null);   // null = add, id = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [delTarget, setDelTarget] = useState(null);   // pekerja obj for confirm delete
  const [viewTarget, setViewTarget] = useState(null); // pekerja obj for view detail
  // ── Import states ──
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null); // { imported, errors }

  // ── Kelola Data (Vendor & Tipe Karyawan) states ──
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState('vendor'); // 'vendor' | 'karyawan'
  const [manageLoading, setManageLoading] = useState(false);
  const [vendorRows, setVendorRows] = useState([]);
  const [karyawanRows, setKaryawanRows] = useState([]);
  const [mdEditing, setMdEditing] = useState(null); // { type, id } sedang diedit
  const [mdInput, setMdInput] = useState('');
  const [mdSaving, setMdSaving] = useState(false);
  const [mdDelTarget, setMdDelTarget] = useState(null); // { type, id, label } konfirmasi hapus
  const [mdDeleting, setMdDeleting] = useState(false);

  // ── Auth guard ──
  // Removed custom Auth guard, handled by ProtectedRoute


  // ── Load lookup data (Consolidated & In-Memory Cached) ──
  const loadLookupData = useCallback((forceRefresh = false) => {
    getAllLookups(forceRefresh)
      .then((lookups) => {
        if (lookups) {
          setAsalList(lookups.asal || []);
          setKaryawanList(lookups.karyawan || []);
          setVendorList(lookups.vendor || []);
          setPekerjaanList(lookups.pekerjaan && lookups.pekerjaan.length > 0 ? lookups.pekerjaan : [
            { pekerjaan_id: 3, jenis_pekerjaan: 'Lembur' },
            { pekerjaan_id: 1, jenis_pekerjaan: 'Ketinggian' },
            { pekerjaan_id: 2, jenis_pekerjaan: 'Ruang Terbatas' }
          ]);
          setSafetyUsersList(lookups.safety || []);
          if (lookups.area_kerja && lookups.area_kerja.length > 0) {
            setAreaKerjaList(lookups.area_kerja);
          }
        }
      })
      .catch(() => { }); // lookup gagal tidak fatal
  }, []);

  useEffect(() => { loadLookupData(); }, [loadLookupData]);

  // Debounce kotak pencarian sebelum dikirim ke server.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  // ── Load pekerja ──
  const loadPekerja = useCallback(async () => {
    setLoading(true);
    try {
      const { data, total: totalRows } = await listPekerja({
        page,
        size,
        search: debouncedSearch || undefined,
      });
      setPekerjaList(data);
      setTotal(totalRows);
    } catch (e) {
      showToast(e.message || 'Gagal memuat data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, size, debouncedSearch]);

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
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !modal && !delTarget && !viewTarget) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // 3. Escape key
      if (e.key === 'Escape') {
        if (modal) closeModal();
        else if (delTarget) setDelTarget(null);
        else if (viewTarget) setViewTarget(null);
        else if (importModal) closeImportModal();
        else if (manageOpen) {
          if (mdDelTarget) setMdDelTarget(null);
          else closeManageModal();
        }
        else if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
          navigate('/ftw');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, delTarget, viewTarget, importModal, manageOpen, mdDelTarget, navigate]);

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

  // ── Pagination derived values ──
  // Server sudah memfilter, jadi tabel langsung memakai pekerjaList.
  const totalPages = Math.max(1, Math.ceil(total / size));
  const rangeStart = total === 0 ? 0 : (page - 1) * size + 1;
  const rangeEnd = Math.min(page * size, total);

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
      tanggal_lahir: p.tanggal_lahir ? p.tanggal_lahir.split('T')[0] : '',
      asal_id: p.asal_id != null ? String(p.asal_id) : '',
      karyawan_id: p.karyawan_id != null ? String(p.karyawan_id) : '',
      vendor_id: p.vendor_id != null ? String(p.vendor_id) : '',
      pekerjaan_id: p.pekerjaan_id != null ? String(p.pekerjaan_id) : '',
      nama_pekerjaan: p.nama_pekerjaan || '',
      area_kerja: p.area_kerja || '',
      nama_safety: p.nama_safety || '',
      nama_safety_vendor: p.nama_safety_vendor || '',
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
      if (name === 'tanggal_lahir' && value) {
        const birth = new Date(value);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
          age--;
        }
        if (age >= 0 && age < 120) {
          next.umur = String(age);
        }
      }
      // Saat asal berubah, reset field yang tidak relevan
      if (name === 'asal_id') {
        const namaAsal = asalList.find(a => String(a.asal_id) === value)?.nama_asal || '';
        if (namaAsal.toLowerCase().includes('karyawan smart')) {
          next.vendor_id = '';          // reset vendor
          next.nama_safety_vendor = ''; // reset vendor safety
        } else if (namaAsal.toLowerCase().includes('vendor') || namaAsal.toLowerCase().includes('kontraktor')) {
          next.karyawan_id = '';        // reset tipe karyawan
        } else {
          next.karyawan_id = '';
          next.vendor_id = '';
          next.nama_safety_vendor = '';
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
        tanggal_lahir: form.tanggal_lahir || null,
        asal_id: form.asal_id !== '' ? Number(form.asal_id) : null,
        karyawan_id: form.karyawan_id !== '' ? Number(form.karyawan_id) : null,
        vendor_id: form.vendor_id !== '' ? Number(form.vendor_id) : null,
        pekerjaan_id: form.pekerjaan_id !== '' ? Number(form.pekerjaan_id) : null,
        nama_pekerjaan: form.nama_pekerjaan || null,
        area_kerja: form.area_kerja || null,
        nama_safety: form.nama_safety || null,
        nama_safety_vendor: form.nama_safety_vendor || null,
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

  // ── Import Excel ──
  const openImportModal = () => {
    setImportFile(null);
    setImportResult(null);
    setImportModal(true);
  };

  const closeImportModal = () => {
    setImportModal(false);
    setImportFile(null);
    setImportResult(null);
    setImporting(false);
  };

  const handleImportFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) {
      const ext = f.name.split('.').pop()?.toLowerCase();
      if (!['xlsx', 'xls', 'csv'].includes(ext)) {
        showToast('Format file harus .xlsx, .xls, atau .csv.', 'error');
        e.target.value = '';
        return;
      }
      setImportFile(f);
    }
  };

  const handleImportSubmit = async () => {
    if (!importFile) {
      showToast('Pilih file terlebih dahulu.', 'error');
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const result = await importPekerja(importFile);
      setImportResult(result);
      if (result.imported > 0) {
        showToast(result.message, 'success');
        loadPekerja();
      }
    } catch (err) {
      showToast(err.message || 'Gagal mengimpor data.', 'error');
      setImporting(false);
    }
  };

  // ── Kelola Data: Vendor & Tipe Karyawan ──
  const loadMasterData = useCallback(async () => {
    setManageLoading(true);
    try {
      const [v, k] = await Promise.all([listMasterVendors(), listMasterKaryawan()]);
      setVendorRows(v);
      setKaryawanRows(k);
    } catch (e) {
      showToast(e.message || 'Gagal memuat data master.', 'error');
    } finally {
      setManageLoading(false);
    }
  }, []);

  const openManageModal = () => {
    setManageOpen(true);
    setMdEditing(null);
    setMdInput('');
    setMdDelTarget(null);
    loadMasterData();
  };

  const closeManageModal = () => {
    setManageOpen(false);
    setMdEditing(null);
    setMdInput('');
    setMdDelTarget(null);
  };

  const switchManageTab = (tab) => {
    setManageTab(tab);
    setMdEditing(null);
    setMdInput('');
    setMdDelTarget(null);
  };

  // Mulai tambah (tab aktif) / edit baris
  const startAddMaster = () => {
    setMdEditing({ type: manageTab, id: null });
    setMdInput('');
  };

  const startEditMaster = (type, row) => {
    const label = type === 'vendor' ? row.nama_vendor : row.tipe_karyawan;
    setMdEditing({ type, id: type === 'vendor' ? row.vendor_id : row.karyawan_id });
    setMdInput(label);
  };

  const cancelEditMaster = () => {
    setMdEditing(null);
    setMdInput('');
  };

  const handleMdInputChange = (e) => setMdInput(e.target.value);

  const handleSaveMaster = async () => {
    const val = mdInput.trim();
    if (!val) {
      showToast('Nama tidak boleh kosong.', 'error');
      return;
    }
    setMdSaving(true);
    try {
      if (manageTab === 'vendor') {
        if (mdEditing?.id) await updateVendor(mdEditing.id, val);
        else await createVendor(val);
        showToast(mdEditing?.id ? 'Nama vendor berhasil diperbarui.' : 'Nama vendor berhasil ditambahkan.');
      } else {
        if (mdEditing?.id) await updateKaryawan(mdEditing.id, val);
        else await createKaryawan(val);
        showToast(mdEditing?.id ? 'Tipe karyawan berhasil diperbarui.' : 'Tipe karyawan berhasil ditambahkan.');
      }
      setMdEditing(null);
      setMdInput('');
      await loadMasterData();
      // Muat ulang lookup + data pekerja agar tabel utama ikut ter-update
      loadLookupData();
      loadPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan data.', 'error');
    } finally {
      setMdSaving(false);
    }
  };

  const handleDeleteMaster = async () => {
    if (!mdDelTarget) return;
    setMdDeleting(true);
    try {
      if (mdDelTarget.type === 'vendor') await deleteVendor(mdDelTarget.id);
      else await deleteKaryawan(mdDelTarget.id);
      showToast(`${mdDelTarget.label} berhasil dihapus.`);
      setMdDelTarget(null);
      await loadMasterData();
      loadLookupData();
      loadPekerja();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus data.', 'error');
      setMdDelTarget(null);
    } finally {
      setMdDeleting(false);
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
      <header className="app-header">
        <div className="app-header-container">
          <div className="app-header-brand-wrap">
            <img src={`${import.meta.env.BASE_URL}sinarmas_logo_head.png`} alt="Sinarmas" className="header-brand-logo" />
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
        </div>
      </header>

      {/* ── Main ── */}
      <main className="dp-main">
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate('/ftw')} title="Kembali ke Dashboard Fit to Work">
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
            <button id="kelola-data-btn" className="dp-manage-btn" onClick={openManageModal}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="12" y2="18" />
                <line x1="15" y1="15" x2="12" y2="18" />
              </svg>
              Kelola Data
            </button>
            <button id="import-pekerja-btn" className="dp-import-btn" onClick={openImportModal}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Import Excel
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
            <span className="dp-stat-value">{total}</span>
          </div>
          <div className="dp-stat-card">
            <span className="dp-stat-label">DITAMPILKAN</span>
            <span className="dp-stat-value">{pekerjaList.length}</span>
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
          ) : pekerjaList.length === 0 ? (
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
                    <th>JENIS PEKERJAAN</th>
                    <th>NAMA PEKERJAAN</th>
                    <th>AREA KERJA</th>
                    <th>SAFETY (EHFS)</th>
                    <th>SAFETY VENDOR</th>
                    <th>STATUS</th>
                    <th>TANGGAL</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {pekerjaList.map((p, idx) => (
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
                        <span style={{ fontWeight: 600, color: '#334155' }}>
                          {p.jenis_pekerjaan || (pekerjaanList.find(pk => String(pk.pekerjaan_id) === String(p.pekerjaan_id))?.jenis_pekerjaan) || '—'}
                        </span>
                      </td>
                      <td>{p.nama_pekerjaan || '—'}</td>
                      <td>{p.area_kerja || '—'}</td>
                      <td>{p.nama_safety || '—'}</td>
                      <td>{p.nama_safety_vendor || '—'}</td>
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

        {/* Pagination */}
        {!loading && total > 0 && (
          <div className="dp-pagination">
            <span className="dp-pagination-info">
              Menampilkan {rangeStart}–{rangeEnd} dari {total} data
            </span>
            <div className="dp-pagination-controls">
              <button
                type="button"
                className="dp-page-btn"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Sebelumnya
              </button>
              <span className="dp-page-indicator">Halaman {page} dari {totalPages}</span>
              <button
                type="button"
                className="dp-page-btn"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ══ Modal Tambah / Edit ══ */}
      {modal && (
        <div className="dp-overlay">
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

                  {/* Asal */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">ASAL <span style={{ color: '#f97316' }}>*</span></label>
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
                    // Asal belum dipilih → tampilkan field gabungan "Vendor/Karyawan" dalam keadaan disabled
                    if (!form.asal_id) return (
                      <div className="dp-form-group">
                        <label className="dp-form-label">VENDOR/KARYAWAN <span style={{ color: '#f97316' }}>*</span></label>
                        <select className="dp-form-select" disabled>
                          <option value="">Pilih Asal terlebih dahulu</option>
                        </select>
                      </div>
                    );
                    if (isKaryawanSmart) return (
                      <div className="dp-form-group">
                        <label className="dp-form-label">TIPE KARYAWAN <span style={{ color: '#f97316' }}>*</span></label>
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
                        <label className="dp-form-label">VENDOR <span style={{ color: '#f97316' }}>*</span></label>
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
                    <label className="dp-form-label">UMUR <span style={{ color: '#f97316' }}>*</span></label>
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

                  {/* Tanggal Lahir */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">TANGGAL LAHIR</label>
                    <input
                      name="tanggal_lahir"
                      type="date"
                      className="dp-form-input"
                      value={form.tanggal_lahir}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Jenis Pekerjaan (Dropdown: Lembur, Ketinggian, Ruang Terbatas) */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">JENIS PEKERJAAN <span style={{ color: '#f97316' }}>*</span></label>
                    <select
                      name="pekerjaan_id"
                      className="dp-form-select"
                      value={form.pekerjaan_id}
                      onChange={handleChange}
                      required
                    >
                      <option value="">— Pilih Jenis Pekerjaan —</option>
                      {(pekerjaanList.length > 0 ? pekerjaanList : [
                        { pekerjaan_id: 3, jenis_pekerjaan: 'Lembur' },
                        { pekerjaan_id: 1, jenis_pekerjaan: 'Ketinggian' },
                        { pekerjaan_id: 2, jenis_pekerjaan: 'Ruang Terbatas' }
                      ]).map(p => (
                        <option key={p.pekerjaan_id} value={p.pekerjaan_id}>{p.jenis_pekerjaan}</option>
                      ))}
                    </select>
                  </div>

                  {/* Nama Pekerjaan (Input Teks Bebas Tanpa Dropdown) */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">NAMA PEKERJAAN <span style={{ color: '#f97316' }}>*</span></label>
                    <input
                      name="nama_pekerjaan"
                      className="dp-form-input"
                      placeholder="Contoh: Perbaikan Valve, Cleaning Tangki, dsb."
                      value={form.nama_pekerjaan}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* Area Kerja (Input Teks Bebas Tanpa Dropdown) */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">AREA KERJA <span style={{ color: '#f97316' }}>*</span></label>
                    <input
                      name="area_kerja"
                      className="dp-form-input"
                      placeholder="Contoh: Boiler, Turbin, Workshop, dsb."
                      value={form.area_kerja}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* Nama Safety EHFS (Dropdown Akun Safety) */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">NAMA SAFETY (EHFS) <span style={{ color: '#f97316' }}>*</span></label>
                    <select
                      name="nama_safety"
                      className="dp-form-select"
                      value={form.nama_safety}
                      onChange={handleChange}
                    >
                      <option value="">— Pilih Petugas Safety (Akun) —</option>
                      {form.nama_safety && !safetyUsersList.some(u => u.nama_lengkap === form.nama_safety) && (
                        <option value={form.nama_safety}>{form.nama_safety}</option>
                      )}
                      {safetyUsersList.map(u => (
                        <option key={u.user_id} value={u.nama_lengkap}>{u.nama_lengkap}</option>
                      ))}
                    </select>
                  </div>

                  {/* Nama Safety Vendor (Input Teks Sendiri) */}
                  <div className="dp-form-group">
                    <label className="dp-form-label">NAMA SAFETY VENDOR</label>
                    <input
                      name="nama_safety_vendor"
                      className="dp-form-input"
                      placeholder="Nama safety dari pihak vendor (opsional)"
                      value={form.nama_safety_vendor}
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
        <div className="dp-overlay">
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
        <div className="dp-overlay">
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
                  <span>{viewTarget.umur != null ? `${viewTarget.umur} thn` : '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Tanggal Lahir</label>
                  <span>{viewTarget.tanggal_lahir ? viewTarget.tanggal_lahir.split('T')[0] : '—'}</span>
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
                  <span>{viewTarget.jenis_pekerjaan || (pekerjaanList.find(pk => String(pk.pekerjaan_id) === String(viewTarget.pekerjaan_id))?.jenis_pekerjaan) || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Nama Pekerjaan</label>
                  <span>{viewTarget.nama_pekerjaan || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Area Kerja</label>
                  <span>{viewTarget.area_kerja || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Nama Safety (EHFS)</label>
                  <span>{viewTarget.nama_safety || '—'}</span>
                </div>
                <div className="dp-view-item">
                  <label>Nama Safety Vendor</label>
                  <span>{viewTarget.nama_safety_vendor || '—'}</span>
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

      {/* ══ Import Excel Modal ══ */}
      {importModal && (
        <div className="dp-overlay">
          <div className="dp-modal dp-import-modal">
            <div className="dp-modal-header">
              <h2 className="dp-modal-title">Import Excel Pekerja</h2>
              <button className="dp-modal-close" onClick={closeImportModal}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="dp-modal-body">
              {importResult ? (
                <div className="dp-import-result">
                  <div className={`dp-import-icon ${importResult.imported > 0 ? 'success' : 'error'}`}>
                    {importResult.imported > 0 ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                        strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                        strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                      </svg>
                    )}
                  </div>
                  <p className="dp-import-message">{importResult.message}</p>
                  <p className="dp-import-count">
                    Berhasil: <strong>{importResult.imported}</strong>
                    {importResult.errors?.length > 0 && (
                      <span style={{ marginLeft: '1rem', color: '#dc2626' }}>
                        Gagal: <strong>{importResult.errors.length}</strong>
                      </span>
                    )}
                  </p>
                  {importResult.errors?.length > 0 && (
                    <div className="dp-import-errors">
                      <p className="dp-import-errors-title">Rincian Error:</p>
                      <ul>
                        {importResult.errors.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="dp-modal-footer" style={{ borderTop: 'none', padding: '0.5rem 0 0' }}>
                    <button className="dp-btn-cancel" onClick={closeImportModal}>Tutup</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="dp-import-info">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    <span>
                      Pilih template sesuai asal pekerja (Vendor atau Karyawan), isi, lalu upload di sini.
                      Kolom dropdown di Excel dapat dipilih dari daftar atau diketik manual.
                    </span>
                  </div>

                  <div className="dp-import-template-wrap">
                    <button
                      className="dp-btn-download-template"
                      onClick={() => {
                        downloadTemplatePekerja('vendor').catch(err =>
                          showToast(err.message, 'error')
                        );
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                        strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Template Vendor
                    </button>
                    <button
                      className="dp-btn-download-template"
                      onClick={() => {
                        downloadTemplatePekerja('karyawan').catch(err =>
                          showToast(err.message, 'error')
                        );
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                        strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Template Karyawan
                    </button>
                  </div>

                  <div className="dp-import-file-wrap">
                    <label className="dp-import-file-label">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="12" y1="18" x2="12" y2="12" />
                        <line x1="9" y1="15" x2="12" y2="18" />
                        <line x1="15" y1="15" x2="12" y2="18" />
                      </svg>
                      <span>{importFile ? importFile.name : 'Pilih File Excel…'}</span>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleImportFileChange}
                      />
                    </label>
                  </div>

                  <div className="dp-modal-footer" style={{ borderTop: 'none', padding: '0.5rem 0 0' }}>
                    <button className="dp-btn-cancel" onClick={closeImportModal}>Batal</button>
                    <button
                      className="dp-btn-save"
                      onClick={handleImportSubmit}
                      disabled={!importFile || importing}
                    >
                      {importing ? 'Mengimpor…' : 'Import Data'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══ Kelola Data (Vendor & Tipe Karyawan) Modal ══ */}
      {manageOpen && (
        <div className="dp-overlay">
          <div className="dp-modal dp-manage-modal">
            <div className="dp-modal-header">
              <h2 className="dp-modal-title">Kelola Data</h2>
              <button className="dp-modal-close" onClick={closeManageModal}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="dp-manage-tabs">
              <button
                className={`dp-manage-tab ${manageTab === 'vendor' ? 'active' : ''}`}
                onClick={() => switchManageTab('vendor')}
              >
                Nama Vendor
              </button>
              <button
                className={`dp-manage-tab ${manageTab === 'karyawan' ? 'active' : ''}`}
                onClick={() => switchManageTab('karyawan')}
              >
                Tipe Karyawan
              </button>
            </div>

            <div className="dp-manage-note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>
                Jika data di atas diubah, silakan <strong>download template Excel</strong> kembali
                (menu <em>Import Excel</em>) untuk mendapatkan versi template terbaru agar daftar
                pilihan pada dropdown ikut diperbarui.
              </span>
            </div>

            <div className="dp-modal-body">
              {manageLoading ? (
                <div className="dp-loading">Memuat data…</div>
              ) : (
                <>
                  {/* Form tambah/edit */}
                  {mdEditing && (
                    <div className="dp-manage-form">
                      <label className="dp-form-label">
                        {mdEditing?.id
                          ? (manageTab === 'vendor' ? 'UBAH NAMA VENDOR' : 'UBAH TIPE KARYAWAN')
                          : (manageTab === 'vendor' ? 'NAMA VENDOR BARU' : 'TIPE KARYAWAN BARU')}
                      </label>
                      <div className="dp-manage-form-row">
                        <input
                          className="dp-form-input"
                          value={mdInput}
                          onChange={handleMdInputChange}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSaveMaster(); } }}
                          placeholder={manageTab === 'vendor' ? 'Masukkan nama vendor' : 'Masukkan tipe karyawan'}
                          autoFocus
                        />
                        <button className="dp-btn-save" onClick={handleSaveMaster} disabled={mdSaving}>
                          {mdSaving ? 'Menyimpan…' : (mdEditing?.id ? 'Simpan' : 'Tambah')}
                        </button>
                        <button className="dp-btn-cancel" onClick={cancelEditMaster} disabled={mdSaving}>Batal</button>
                      </div>
                    </div>
                  )}

                  {/* Tabel daftar */}
                  {manageTab === 'vendor' ? (
                    <table className="dp-manage-table">
                      <thead>
                        <tr>
                          <th>NO</th>
                          <th>NAMA VENDOR</th>
                          <th>DIPAKAI</th>
                          <th>AKSI</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vendorRows.length === 0 ? (
                          <tr><td colSpan="4" className="dp-manage-empty">Belum ada vendor.</td></tr>
                        ) : vendorRows.map((row, idx) => (
                          <tr key={row.vendor_id}>
                            <td>{idx + 1}</td>
                            <td>{row.nama_vendor}</td>
                            <td>{row.used_count} pekerja</td>
                            <td>
                              <div className="dp-action-btns">
                                <button className="dp-btn-edit" title="Edit"
                                  onClick={() => startEditMaster('vendor', row)}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                    strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button className="dp-btn-delete" title="Hapus"
                                  onClick={() => setMdDelTarget({ type: 'vendor', id: row.vendor_id, label: row.nama_vendor })}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                    strokeLinecap="round" strokeLinejoin="round">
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
                  ) : (
                    <table className="dp-manage-table">
                      <thead>
                        <tr>
                          <th>NO</th>
                          <th>TIPE KARYAWAN</th>
                          <th>DIPAKAI</th>
                          <th>AKSI</th>
                        </tr>
                      </thead>
                      <tbody>
                        {karyawanRows.length === 0 ? (
                          <tr><td colSpan="4" className="dp-manage-empty">Belum ada tipe karyawan.</td></tr>
                        ) : karyawanRows.map((row, idx) => (
                          <tr key={row.karyawan_id}>
                            <td>{idx + 1}</td>
                            <td>{row.tipe_karyawan}</td>
                            <td>{row.used_count} pekerja</td>
                            <td>
                              <div className="dp-action-btns">
                                <button className="dp-btn-edit" title="Edit"
                                  onClick={() => startEditMaster('karyawan', row)}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                    strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button className="dp-btn-delete" title="Hapus"
                                  onClick={() => setMdDelTarget({ type: 'karyawan', id: row.karyawan_id, label: row.tipe_karyawan })}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                    strokeLinecap="round" strokeLinejoin="round">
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
                  )}
                </>
              )}
            </div>

            {!mdEditing && (
              <div className="dp-modal-footer">
                <button className="dp-btn-cancel" onClick={closeManageModal}>Tutup</button>
                <button className="dp-btn-save" onClick={startAddMaster}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                    strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  {manageTab === 'vendor' ? 'Tambah Vendor' : 'Tambah Tipe'}
                </button>
              </div>
            )}
          </div>

          {/* Konfirmasi hapus */}
          {mdDelTarget && (
            <div className="dp-overlay">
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
                <h3 className="dp-confirm-title">Hapus {manageTab === 'vendor' ? 'Vendor' : 'Tipe Karyawan'}?</h3>
                <p className="dp-confirm-desc">
                  <strong>{mdDelTarget.label}</strong> akan dihapus dari daftar.
                  Data tidak dapat dihapus jika masih dipakai oleh data pekerja.
                </p>
                <div className="dp-confirm-actions">
                  <button className="dp-btn-cancel" onClick={() => setMdDelTarget(null)} disabled={mdDeleting}>Batal</button>
                  <button className="dp-btn-confirm-delete" onClick={handleDeleteMaster} disabled={mdDeleting}>
                    {mdDeleting ? 'Menghapus…' : 'Ya, Hapus'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
