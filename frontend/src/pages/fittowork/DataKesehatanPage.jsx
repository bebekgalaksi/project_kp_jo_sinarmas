import { useEffect, useState, useMemo, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  listAntrean,
  createAntrean,
  resetAntrean,
  listPekerja,
  createKesehatan,
  updateKesehatan,
  deleteKesehatan,
  getKesehatanByPekerja,
  getAntreanScopeOptions,
  downloadTemplateAntrean,
  importAntrean,
  deleteAntrean,
  getAllLookups
} from './api';
import { getUnfitReasons, calculateStatus } from './unfitReasons';
import './DataKesehatanPage.css';

// Nama manusiawi tiap variabel penyebab UNFIT (untuk banner).
const UNFIT_FIELD_LABELS = {
  tekanan_darah: 'Tekanan Darah',
  romberg_test: 'Romberg Test',
  suhu: 'Suhu',
  nadi: 'Nadi',
  spo2: 'SpO2',
  penyakit_sekarang: 'Penyakit Sekarang',
  riwayat_penyakit: 'Riwayat Penyakit'
};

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

const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDateDisplay = (dateStr) => {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

export default function DataKesehatanPage() {
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  const userName = user?.nama_lengkap || '-';
  const roles = user?.roles || [];
  const isSuperadmin = roles.includes('superadmin');
  const canSwitchModule = Boolean(user);

  const [pekerjaList, setPekerjaList] = useState([]);
  const [petugasMedisList, setPetugasMedisList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tanggal antrean aktif (default hari ini). Antrean kosong otomatis saat
  // tanggal berganti karena tampilan hanya memuat entri tanggal tsb.
  const [selectedDate, setSelectedDate] = useState(todayStr());

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'menunggu', 'selesai'

  // Form State
  const [targetPekerja, setTargetPekerja] = useState(null); // Pekerja yg sedang diinput kesehatannya
  const [editingKesehatanId, setEditingKesehatanId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // History State
  const [historyPekerja, setHistoryPekerja] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Import Antrean State
  const [importOpen, setImportOpen] = useState(false);
  const [scopeOptions, setScopeOptions] = useState({ karyawan: [], vendor: [] });
  const [scopeType, setScopeType] = useState(''); // 'karyawan' | 'vendor'
  const [scopeId, setScopeId] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  // Kelola Antrian Mode State (default: hanya input kesehatan; jika aktif: bisa hapus antrean)
  const [isManagingAntrean, setIsManagingAntrean] = useState(false);

  // Tambah Antrian Modal State
  const [addAntreanModal, setAddAntreanModal] = useState(false);
  const [allPekerjaList, setAllPekerjaList] = useState([]);
  const [allPekerjaLoading, setAllPekerjaLoading] = useState(false);
  const [selectedPekerjaId, setSelectedPekerjaId] = useState('');
  const [addCatatan, setAddCatatan] = useState('');
  const [pekerjaFilterText, setPekerjaFilterText] = useState('');
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState('');
  const [jenisPekerjaanOptions, setJenisPekerjaanOptions] = useState([]);
  const [safetyOptions, setSafetyOptions] = useState([]);
  const [areaKerjaOptions, setAreaKerjaOptions] = useState([]);
  const [addForm, setAddForm] = useState({ jenis_pekerjaan: '', nama_pekerjaan: '', deskripsi_pekerjaan: '', area_kerja: '', nama_safety: '' });

  // Toast
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Pagination state (server-side; data bisa > 100 baris per tanggal)
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [total, setTotal] = useState(0);

  // ── Fetch Data ──
  const fetchAntrean = async (tanggal = selectedDate, pageArg = page, searchArg = searchQuery) => {
    try {
      setLoading(true);
      const result = await listAntrean({
        tanggal,
        page: pageArg,
        size,
        search: searchArg.trim() || undefined,
      });
      setPekerjaList(result.data);
      setTotal(result.total ?? result.data.length);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchLookups = async () => {
    try {
      const lookups = await getAllLookups();
      if (lookups) {
        setPetugasMedisList(lookups.medis || []);
      }
    } catch (err) {
      // lookup gagal tidak fatal bagi tabel antrean
    }
  };

  // Refetch saat tanggal atau halaman berubah. Pencarian ditangani debounce
  // di efek terpisah di bawah agar tidak memicu request tiap ketikan.
  useEffect(() => {
    fetchAntrean(selectedDate, page, searchQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, page]);

  // Debounce pencarian lalu reset ke halaman 1.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      fetchAntrean(selectedDate, 1, searchQuery);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  useEffect(() => {
    fetchLookups();
  }, []);

  // Reset halaman ketika tanggal antrean berubah.
  useEffect(() => {
    setPage(1);
  }, [selectedDate]);

  const searchInputRef = useRef(null);

  // ── Keyboard Accessibility & Form Navigation ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. If currently in search box, pressing Esc clears search and blurs
      if (e.target === searchInputRef.current && e.key === 'Escape') {
        setSearchQuery('');
        searchInputRef.current?.blur();
        return;
      }

      // 2. Focus search box on '/' or 'Ctrl+K' / 'Cmd+K'
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !targetPekerja && !historyPekerja) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // 3. Escape key handling
      if (e.key === 'Escape') {
        if (targetPekerja) {
          setTargetPekerja(null);
          setEditingKesehatanId(null);
        } else if (historyPekerja) {
          setHistoryPekerja(null);
        } else if (importOpen) {
          closeImport();
        } else if (addAntreanModal) {
          setAddAntreanModal(false);
        } else if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
          // Navigate back to Fit to Work dashboard
          navigate('/ftw');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [targetPekerja, historyPekerja, importOpen, addAntreanModal, navigate]);

  // Autofocus first editable field when modal opens
  useEffect(() => {
    if (targetPekerja) {
      setTimeout(() => {
        const firstInput = document.querySelector('input[name="tekanan_darah"]');
        firstInput?.focus();
      }, 50);
    }
  }, [targetPekerja]);

  // Smart Form KeyDown: Enter moves down to next input field, Ctrl+Enter submits
  const handleFormKeyDown = (e) => {
    // Quick submit with Ctrl+Enter or Cmd+Enter from anywhere in the form
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e);
      return;
    }

    // Enter navigation to move down to next input
    if (e.key === 'Enter') {
      const target = e.target;
      const formEl = target.form;
      if (!formEl) return;

      // Allow Shift+Enter in textareas for newline
      if (target.tagName === 'TEXTAREA' && e.shiftKey) {
        return;
      }

      if (target.type === 'submit') return;

      e.preventDefault();

      // Find all editable controls
      const elements = Array.from(
        formEl.querySelectorAll('input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]), button[type="submit"]:not([disabled])')
      );

      const currentIndex = elements.indexOf(target);
      if (currentIndex > -1 && currentIndex < elements.length - 1) {
        elements[currentIndex + 1]?.focus();
      } else if (currentIndex === elements.length - 1) {
        handleSubmit(e);
      }
    }
  };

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
      fetchAntrean(); // entri antrean terkait kembali berstatus menunggu
    } catch (err) {
      showToast(err.message || 'Gagal menghapus pemeriksaan.', 'error');
    }
  };

  // Penyebab UNFIT dihitung dari helper bersama (satu sumber kebenaran) untuk
  // menandai field yang membuat pekerja UNFIT.
  const unfitReasons = useMemo(() => getUnfitReasons(form), [form]);
  const isUnfitForm = form.status_kondisi === 'UNFIT';
  const isUnfitCause = (key) => isUnfitForm && unfitReasons.includes(key);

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
        submitted_at: form.submitted_at || getCurrentDateTimeLocal(),
        status_dilengkapi: true
      };

      if (editingKesehatanId) {
        await updateKesehatan(editingKesehatanId, payloadKesehatan);
        showToast('Data Pemeriksaan berhasil diperbarui!', 'success');
      } else {
        // Kirim antrean_id agar entri antrean yang selesai deterministik
        // (sesuai baris tanggal yang dibuka petugas).
        if (targetPekerja.antrean_id) {
          payloadKesehatan.antrean_id = targetPekerja.antrean_id;
        }
        await createKesehatan(payloadKesehatan);
        showToast('Data Pemeriksaan baru berhasil disimpan!', 'success');
      }

      setTargetPekerja(null);
      setEditingKesehatanId(null);
      if (historyPekerja) {
        const updated = await getKesehatanByPekerja(historyPekerja.pekerja_id);
        setHistoryList(updated || []);
      }
      fetchAntrean(); // Refresh antrean tanggal aktif

    } catch (err) {
      showToast(err.message || 'Terjadi kesalahan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFromQueue = async (antreanId, nama) => {
    if (!window.confirm(`Keluarkan ${nama} dari antrean pemeriksaan?`)) return;
    try {
      await deleteAntrean(antreanId);
      showToast(`${nama} berhasil dikeluarkan dari antrean.`, 'success');
      fetchAntrean();
    } catch (err) {
      showToast(err.message || 'Gagal mengeluarkan pekerja dari antrean.', 'error');
    }
  };

  const handleResetQueue = async () => {
    if (!window.confirm(`Kosongkan semua antrean yang berstatus 'Menunggu' pada tanggal ${formatDateDisplay(selectedDate)}?`)) return;
    try {
      const res = await resetAntrean(selectedDate);
      showToast(res.message || 'Antrean berhasil dikosongkan.', 'success');
      fetchAntrean();
    } catch (err) {
      showToast(err.message || 'Gagal mengosongkan antrean.', 'error');
    }
  };

  const emptyAddForm = { jenis_pekerjaan: '', nama_pekerjaan: '', deskripsi_pekerjaan: '', area_kerja: '', nama_safety: '' };

  const handleAddFormChange = (e) => {
    const { name, value } = e.target;
    setAddForm(prev => ({ ...prev, [name]: value }));
  };

  // Isi addForm dari data pekerja terpilih.
  // Pekerja master tidak lagi menyimpan penugasan; penugasan diisi di form antrean ini.
  const prefillAddFormFromPekerja = () => {
    setAddForm({
      jenis_pekerjaan: '',
      nama_pekerjaan: '',
      deskripsi_pekerjaan: '',
      area_kerja: '',
      nama_safety: 'EHFS',
    });
  };

  const openAddAntrean = async () => {
    setSelectedPekerjaId('');
    setAddCatatan('');
    setPekerjaFilterText('');
    setAddError('');
    setAddForm(emptyAddForm);
    setAddAntreanModal(true);
    try {
      const lookups = await getAllLookups();
      if (lookups) {
        if (!jenisPekerjaanOptions.length) setJenisPekerjaanOptions(lookups.pekerjaan || []);
        if (!safetyOptions.length) setSafetyOptions(lookups.safety || []);
        if (!areaKerjaOptions.length) setAreaKerjaOptions(lookups.area_kerja || []);
      }
    } catch (err) {
      // lookup gagal tidak fatal; opsi dibiarkan kosong
    }
    if (allPekerjaList.length === 0) {
      setAllPekerjaLoading(true);
      try {
        const res = await listPekerja({ page: 1, size: 500 });
        setAllPekerjaList(res.data || []);
      } catch (err) {
        setAddError('Gagal memuat daftar pekerja.');
      } finally {
        setAllPekerjaLoading(false);
      }
    }
  };

  const handleSaveAddAntrean = async (e) => {
    e.preventDefault();
    if (!selectedPekerjaId) {
      setAddError('Silakan pilih salah satu pekerja.');
      return;
    }
    const requiredFields = [
      ['jenis_pekerjaan', 'Jenis Pekerjaan'],
      ['nama_pekerjaan', 'Nama Pekerjaan'],
      ['deskripsi_pekerjaan', 'Deskripsi Pekerjaan'],
      ['area_kerja', 'Area Kerja'],
      ['nama_safety', 'Nama Safety (EHFS)'],
    ];
    for (const [key, label] of requiredFields) {
      if (!String(addForm[key] || '').trim()) {
        setAddError(`${label} wajib diisi.`);
        return;
      }
    }
    setAddSaving(true);
    setAddError('');
    try {
      await createAntrean({
        pekerja_id: Number(selectedPekerjaId),
        tanggal_antrean: selectedDate,
        catatan: addCatatan.trim() || undefined,
        jenis_pekerjaan: addForm.jenis_pekerjaan.trim(),
        nama_pekerjaan: addForm.nama_pekerjaan.trim(),
        deskripsi_pekerjaan: addForm.deskripsi_pekerjaan.trim(),
        area_kerja: addForm.area_kerja.trim(),
        nama_safety: addForm.nama_safety.trim(),
      });
      showToast('Pekerja berhasil ditambahkan ke antrean.', 'success');
      setAddAntreanModal(false);
      setSelectedPekerjaId('');
      setAddCatatan('');
      setPekerjaFilterText('');
      setAddForm(emptyAddForm);
      fetchAntrean();
    } catch (err) {
      setAddError(err.message || 'Gagal menambahkan pekerja ke antrean.');
    } finally {
      setAddSaving(false);
    }
  };

  const filteredMasterPekerja = useMemo(() => {
    if (!pekerjaFilterText.trim()) return allPekerjaList;
    const q = pekerjaFilterText.toLowerCase();
    return allPekerjaList.filter(p => {
      const nama = (p.nama_pekerja || '').toLowerCase();
      const vendor = (p.nama_vendor || p.vendor_nama || '').toLowerCase();
      const karyawan = (p.tipe_karyawan || p.karyawan_tipe || '').toLowerCase();
      const asal = (p.nama_asal || p.asal_nama || '').toLowerCase();
      return nama.includes(q) || vendor.includes(q) || karyawan.includes(q) || asal.includes(q);
    });
  }, [allPekerjaList, pekerjaFilterText]);

  const selectedPekerjaObj = useMemo(() => {
    return allPekerjaList.find(p => String(p.pekerja_id) === String(selectedPekerjaId)) || null;
  }, [allPekerjaList, selectedPekerjaId]);

  // Auto-select jika hasil filter hanya ada 1 pekerja dan belum dipilih
  useEffect(() => {
    if (addAntreanModal && filteredMasterPekerja.length === 1) {
      const onlyOne = filteredMasterPekerja[0];
      const inQueue = pekerjaList.some(q => q.pekerja_id === onlyOne.pekerja_id && q.status_antrean === 'menunggu');
      if (!inQueue && String(selectedPekerjaId) !== String(onlyOne.pekerja_id)) {
        setSelectedPekerjaId(String(onlyOne.pekerja_id));
        prefillAddFormFromPekerja();
      }
    }
  }, [filteredMasterPekerja, addAntreanModal, pekerjaList, selectedPekerjaId]);

  // ── Import Antrean ──
  const openImport = async () => {
    setImportOpen(true);
    setScopeType('');
    setScopeId('');
    setImportFile(null);
    setImportResult(null);
    try {
      const opts = await getAntreanScopeOptions();
      setScopeOptions(opts || { karyawan: [], vendor: [] });
    } catch (err) {
      showToast(err.message || 'Gagal memuat pilihan Karyawan/Vendor.', 'error');
    }
  };

  const closeImport = () => {
    setImportOpen(false);
    setImportFile(null);
    setImportResult(null);
    setImporting(false);
  };

  const scopeReady = Boolean(scopeType && scopeId !== '');
  const currentScope = { type: scopeType, id: scopeId };

  const handleScopeTypeChange = (type) => {
    setScopeType(type);
    setScopeId(''); // pilih salah satu; reset id saat tipe berubah
  };

  const handleDownloadTemplate = async () => {
    if (!scopeReady) {
      showToast('Pilih Tipe Karyawan atau Vendor terlebih dahulu.', 'error');
      return;
    }
    try {
      await downloadTemplateAntrean(currentScope);
    } catch (err) {
      showToast(err.message || 'Gagal mengunduh template.', 'error');
    }
  };

  const handleImportFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) {
      const ext = f.name.split('.').pop()?.toLowerCase();
      if (!['xlsx', 'xls', 'csv'].includes(ext)) {
        showToast('Format file harus .xlsx atau .csv.', 'error');
        e.target.value = '';
        return;
      }
      setImportFile(f);
    }
  };

  const handleImportSubmit = async () => {
    if (!scopeReady) {
      showToast('Pilih Tipe Karyawan atau Vendor terlebih dahulu.', 'error');
      return;
    }
    if (!importFile) {
      showToast('Pilih file terlebih dahulu.', 'error');
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const result = await importAntrean(importFile, currentScope);
      setImportResult(result);
      if (result.queued > 0) {
        showToast(result.message, 'success');
        // Arahkan tampilan ke tanggal antrean hari ini agar hasil terlihat.
        setSelectedDate(todayStr());
        fetchAntrean(todayStr());
      }
    } catch (err) {
      showToast(err.message || 'Gagal mengimpor antrean.', 'error');
      setImporting(false);
    }
  };

  // ── Derived Data ──
  // Pencarian & pagination dilakukan di server; filter status tetap lokal agar
  // responsif. `pekerjaList` hanya berisi baris halaman aktif.
  const filtered = useMemo(() => {
    if (filterStatus === 'all') return pekerjaList;
    return pekerjaList.filter(p => p.status_antrean === filterStatus);
  }, [pekerjaList, filterStatus]);

  // Statistik untuk tanggal terpilih (dihitung dari seluruh hasil, bukan hanya
  // halaman aktif; server mengirim total per halaman+filter).
  const stats = useMemo(() => {
    const menunggu = pekerjaList.filter(p => p.status_antrean === 'menunggu').length;
    const selesai = pekerjaList.filter(p => p.status_antrean === 'selesai').length;
    return { total, menunggu, selesai };
  }, [pekerjaList, total]);

  const totalPages = Math.max(1, Math.ceil(total / size));
  const rangeStart = total === 0 ? 0 : (page - 1) * size + 1;
  const rangeEnd = Math.min(page * size, total);

  return (
    <div className="dk-root">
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
      <main className="dk-main">
        <div className="app-subpage-header">
          <div className="app-subpage-title-wrap">
            <button className="app-subpage-back-btn" onClick={() => navigate('/ftw')} title="Kembali ke Dashboard Fit to Work">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              <span>Kembali</span>
            </button>
            <div className="app-subpage-divider"></div>
            <div>
              <span className="app-subpage-breadcrumb">Fit to Work</span>
              <h1 className="dk-page-title" style={{ margin: 0 }}>Data Kesehatan Pekerja</h1>
            </div>
          </div>

          <div className="app-subpage-actions">
            <button
              id="kelola-antrean-btn"
              className={`dp-manage-btn ${isManagingAntrean ? 'active' : ''}`}
              onClick={() => setIsManagingAntrean(prev => !prev)}
              title="Kelola antrean (aktifkan mode hapus/keluarkan pekerja dari antrean)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="12" y2="18" />
                <line x1="15" y1="15" x2="12" y2="18" />
              </svg>
              {isManagingAntrean ? 'Selesai Kelola' : 'Kelola Antrian'}
            </button>

            <button
              id="import-antrean-btn"
              className="dp-import-btn"
              onClick={openImport}
              title="Import antrean dari file Excel"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Impor Antrian
            </button>

            <button
              id="tambah-antrean-btn"
              className="dk-add-btn"
              onClick={openAddAntrean}
              title="Tambah pekerja ke antrean secara manual"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Tambah Antrian
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="dk-stats">
          <div className="dk-stat-card orange">
            <span className="dk-stat-label">TOTAL ANTREAN ({formatDateDisplay(selectedDate)})</span>
            <span className="dk-stat-value">{stats.total}</span>
          </div>
          <div className="dk-stat-card amber">
            <span className="dk-stat-label">MENUNGGU DIPERIKSA</span>
            <span className="dk-stat-value">{stats.menunggu}</span>
          </div>
          <div className="dk-stat-card green">
            <span className="dk-stat-label">SUDAH DIPERIKSA</span>
            <span className="dk-stat-value">{stats.selesai}</span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="dk-toolbar">
          <div className="dk-date-wrap">
            <label className="dk-date-label" htmlFor="antrean-date">Tanggal Antrean</label>
            <input
              id="antrean-date"
              type="date"
              className="dk-date-input"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value || todayStr())}
            />
            {selectedDate !== todayStr() && (
              <button
                type="button"
                className="dk-date-today-btn"
                onClick={() => setSelectedDate(todayStr())}
                title="Kembali ke antrean hari ini"
              >
                Hari Ini
              </button>
            )}
          </div>

          <select
            className="dk-search"
            style={{ paddingLeft: '0.8rem', minWidth: '150px', flex: '0 1 auto' }}
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
          >
            <option value="all">Semua Status</option>
            <option value="menunggu">Menunggu Diperiksa</option>
            <option value="selesai">Sudah Diperiksa</option>
          </select>

          <div className="dk-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="dk-search"
              placeholder="Cari pekerja, asal, atau jenis..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Banner Mode Kelola Antrian */}
        {isManagingAntrean && (
          <div className="dk-manage-banner">
            <div className="dk-manage-banner-text">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>
                <strong>Mode Kelola Antrian Aktif:</strong> Klik tombol <em>Keluarkan</em> pada baris pekerja yang ingin dihapus dari antrean hari ini.
              </span>
            </div>
            <div className="dk-manage-banner-actions">
              {stats.menunggu > 0 && (
                <button
                  type="button"
                  className="dk-btn-clear-queue"
                  onClick={handleResetQueue}
                  title="Keluarkan semua pekerja yang menunggu dari antrean tanggal ini"
                >
                  Kosongkan Antrean Menunggu ({stats.menunggu})
                </button>
              )}
              <button
                type="button"
                className="dk-btn-done-manage"
                onClick={() => setIsManagingAntrean(false)}
              >
                Selesai
              </button>
            </div>
          </div>
        )}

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
                    <th>NAMA PEKERJAAN</th>
                    <th>AREA KERJA</th>
                    <th>STATUS PEMERIKSAAN</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => {
                    const isSelesai = p.status_antrean === 'selesai';
                    const checkCount = p.total_kesehatan ?? 0;
                    const hasChecked = isSelesai || checkCount > 0;

                    return (
                      <tr key={p.antrean_id}>
                        <td style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>
                          {p.nama_pekerja}
                          {p.catatan && (
                            <span className="dk-queue-note" title={p.catatan}>⚠ duplikat</span>
                          )}
                        </td>
                        <td>{p.umur ?? '—'}</td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <span style={{ fontWeight: 600, color: '#0f172a' }}>
                              {p.nama_vendor || p.vendor_nama || p.tipe_karyawan || p.karyawan_tipe || p.nama_asal || p.asal_nama || '—'}
                            </span>
                            {(p.nama_vendor || p.vendor_nama || p.tipe_karyawan || p.karyawan_tipe) && (p.nama_asal || p.asal_nama) && (
                              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                {p.nama_asal || p.asal_nama}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: '#334155' }}>
                            {p.jenis_pekerjaan || '—'}
                          </span>
                        </td>
                        <td>{p.nama_pekerjaan || '—'}</td>
                        <td>{p.area_kerja ?? '—'}</td>
                        <td>
                          <div className="dk-status-cell">
                            {isSelesai ? (
                              <>
                                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                  <span className="dk-badge-count checked">{checkCount > 1 ? `${checkCount}x Cek` : 'Sudah Cek'}</span>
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
                              <span className="dk-badge-count pending">Menunggu Diperiksa</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="dk-actions-wrap">
                            <button
                              className="dk-table-action-btn dk-btn-input"
                              onClick={() => openInputKesehatan(p)}
                              title="Input pemeriksaan kesehatan"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                              </svg>
                              <span>{hasChecked ? 'Input Baru' : 'Input Kesehatan'}</span>
                            </button>

                            {hasChecked && (
                              <button
                                className="dk-table-action-btn dk-btn-history"
                                onClick={() => openHistory(p)}
                                title="Lihat riwayat pemeriksaan pekerja ini"
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <circle cx="12" cy="12" r="10"></circle>
                                  <polyline points="12 6 12 12 16 14"></polyline>
                                </svg>
                                <span>Riwayat ({checkCount})</span>
                              </button>
                            )}

                            {isManagingAntrean && !isSelesai && (
                              <button
                                className="dk-table-action-btn dk-btn-queue-remove"
                                onClick={() => handleDeleteFromQueue(p.antrean_id, p.nama_pekerja)}
                                title="Keluarkan pekerja ini dari antrean"
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="18" y1="6" x2="6" y2="18"></line>
                                  <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                                <span>Keluarkan</span>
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

        {/* Pagination */}
        {!loading && total > 0 && (
          <div className="dk-pagination">
            <span className="dk-pagination-info">
              Menampilkan {rangeStart}–{rangeEnd} dari {total} antrean
            </span>
            <div className="dk-pagination-controls">
              <button
                type="button"
                className="dk-page-btn"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Sebelumnya
              </button>
              <span className="dk-page-indicator">Halaman {page} dari {totalPages}</span>
              <button
                type="button"
                className="dk-page-btn"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ── Modal Input / Edit Kesehatan ── */}
      {targetPekerja && (
        <div className="dk-overlay">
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

            <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
              <div className="dk-modal-body">
                {isUnfitForm && unfitReasons.length > 0 && (
                  <div className="dk-unfit-banner" role="alert">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <div className="dk-unfit-banner-text">
                      <strong>Status UNFIT</strong>
                      <span>Penyebab: {unfitReasons.map((key) => UNFIT_FIELD_LABELS[key] || key).join(', ')}</span>
                    </div>
                  </div>
                )}
                <div className="dk-form-grid">
                  <div className="dk-form-group">
                    <label className="dk-form-label">Waktu & Tanggal Pemeriksaan <span style={{ color: 'red' }}>*</span></label>
                    <input
                      type="datetime-local"
                      className="dk-form-input"
                      name="submitted_at"
                      value={form.submitted_at || getCurrentDateTimeLocal()}
                      readOnly
                      disabled
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#475569',
                        cursor: 'not-allowed',
                        borderColor: '#cbd5e1',
                        fontWeight: 600
                      }}
                    />
                  </div>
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
                  <div className={`dk-form-group${isUnfitCause('tekanan_darah') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Tekanan Darah (cth. 120/80) <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('tekanan_darah') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <input
                      type="text" className="dk-form-input" name="tekanan_darah"
                      placeholder="120/80" value={form.tekanan_darah} onChange={handleChange} required
                    />
                  </div>
                  <div className={`dk-form-group${isUnfitCause('nadi') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Nadi (x/mnt) <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('nadi') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <input
                      type="number" className="dk-form-input" name="nadi"
                      placeholder="80" value={form.nadi} onChange={handleChange} required
                    />
                  </div>
                  <div className={`dk-form-group${isUnfitCause('suhu') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Suhu (°C) <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('suhu') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <input
                      type="number" step="0.1" className="dk-form-input" name="suhu"
                      placeholder="36.5" value={form.suhu} onChange={handleChange} required
                    />
                  </div>
                  <div className={`dk-form-group${isUnfitCause('spo2') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">SpO2 (%) <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('spo2') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <input
                      type="number" className="dk-form-input" name="spo2"
                      placeholder="98" value={form.spo2} onChange={handleChange} required
                    />
                  </div>
                  <div className={`dk-form-group${isUnfitCause('romberg_test') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Romberg Test <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('romberg_test') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <select
                      className="dk-form-select" name="romberg_test"
                      value={form.romberg_test} onChange={handleChange} required
                    >
                      <option value="Negatif">Negatif</option>
                      <option value="Positif">Positif</option>
                    </select>
                  </div>
                  <div className={`dk-form-group full-col${isUnfitCause('penyakit_sekarang') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Penyakit Sekarang <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('penyakit_sekarang') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <textarea
                      className="dk-form-textarea" name="penyakit_sekarang"
                      placeholder="Tulis '-' atau 'Tidak ada' jika sehat..." value={form.penyakit_sekarang} onChange={handleChange} required
                    />
                  </div>
                  <div className={`dk-form-group full-col${isUnfitCause('riwayat_penyakit') ? ' dk-field-unfit' : ''}`}>
                    <label className="dk-form-label">Riwayat Penyakit Dahulu <span style={{ color: 'red' }}>*</span>
                      {isUnfitCause('riwayat_penyakit') && <span className="dk-unfit-tag">penyebab unfit</span>}
                    </label>
                    <textarea
                      className="dk-form-textarea" name="riwayat_penyakit"
                      placeholder="Tulis '-' atau 'Tidak ada' jika nihil..." value={form.riwayat_penyakit} onChange={handleChange} required
                    />
                  </div>
                  <div className="dk-form-group full-col">
                    <label className="dk-form-label">Nama Petugas Medis <span style={{ color: 'red' }}>*</span></label>
                    <select
                      className="dk-form-select" name="petugas_medis"
                      value={form.petugas_medis} onChange={handleChange} required
                    >
                      {!petugasMedisList.some(u => u.nama_lengkap === form.petugas_medis) && form.petugas_medis && (
                        <option value={form.petugas_medis}>{form.petugas_medis}</option>
                      )}
                      {petugasMedisList.map(u => (
                        <option key={u.user_id} value={u.nama_lengkap}>{u.nama_lengkap}</option>
                      ))}
                    </select>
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
        <div className="dk-overlay">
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
                  Tambah Pemeriksaan Baru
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

      {/* ── Modal Import Antrean ── */}
      {importOpen && (
        <div className="dk-overlay">
          <div className="dk-modal dk-import-modal">
            <div className="dk-modal-header">
              <div>
                <h2 className="dk-modal-title">Import Antrean Kesehatan</h2>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Pilih <strong>Tipe Karyawan</strong> atau <strong>Vendor</strong> terlebih dahulu,
                  lalu unduh template dan unggah file yang telah diisi.
                </div>
              </div>
              <button className="dk-modal-close" onClick={closeImport}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div className="dk-modal-body">
              {importResult ? (
                <div className="dk-import-result">
                  <div className={`dk-import-icon ${importResult.queued > 0 ? 'success' : 'error'}`}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  </div>
                  <p className="dk-import-message">{importResult.message}</p>
                  <p className="dk-import-count">
                    Masuk antrean: <strong>{importResult.queued}</strong>
                    {importResult.skipped > 0 && (
                      <span style={{ marginLeft: '1rem', color: '#64748b' }}>
                        Dilewati: <strong>{importResult.skipped}</strong>
                      </span>
                    )}
                    {importResult.errors?.length > 0 && (
                      <span style={{ marginLeft: '1rem', color: '#dc2626' }}>
                        Gagal: <strong>{importResult.errors.length}</strong>
                      </span>
                    )}
                  </p>

                  {importResult.warnings?.length > 0 && (
                    <div className="dk-import-warnings">
                      <p className="dk-import-errors-title">Peringatan:</p>
                      <ul>{importResult.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                    </div>
                  )}

                  {importResult.errors?.length > 0 && (
                    <div className="dk-import-errors">
                      <p className="dk-import-errors-title">Rincian Error:</p>
                      <ul>{importResult.errors.map((er, i) => <li key={i}>{er}</li>)}</ul>
                    </div>
                  )}

                  <div className="dk-modal-footer" style={{ borderTop: 'none', padding: '0.5rem 0 0' }}>
                    <button className="dk-btn-cancel" onClick={closeImport}>Tutup</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="dk-import-info">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    <span>
                      Template Antrean memuat 7 kolom: <strong>Nama</strong> (Dropdown pekerja), <strong>Tanggal Kerja</strong> (kosongin auto hari ini), <strong>Jenis Pekerjaan</strong> (Dropdown: Ketinggian, Ruang Terbatas, Lembur), <strong>Nama Pekerjaan</strong> (Free input), <strong>Deskripsi Pekerjaan</strong> (Free input), <strong>Area Kerja</strong> (Free input), dan <strong>Nama Safety (EHFS)</strong> (Dropdown akun safety, default EHFS).
                    </span>
                  </div>

                  {/* Pilih scope: Karyawan ATAU Vendor (wajib salah satu) */}
                  <div className="dk-scope-grid">
                    <div className="dk-form-group">
                      <label className="dk-form-label">Tipe Karyawan</label>
                      <select
                        className="dk-form-select"
                        value={scopeType === 'karyawan' ? scopeId : ''}
                        onChange={(e) => { handleScopeTypeChange('karyawan'); setScopeId(e.target.value); }}
                      >
                        <option value="">— Pilih Tipe Karyawan —</option>
                        {scopeOptions.karyawan.map(k => (
                          <option key={k.karyawan_id} value={k.karyawan_id}>{k.tipe_karyawan}</option>
                        ))}
                      </select>
                    </div>

                    <div className="dk-scope-or">ATAU</div>

                    <div className="dk-form-group">
                      <label className="dk-form-label">Vendor</label>
                      <select
                        className="dk-form-select"
                        value={scopeType === 'vendor' ? scopeId : ''}
                        onChange={(e) => { handleScopeTypeChange('vendor'); setScopeId(e.target.value); }}
                      >
                        <option value="">— Pilih Vendor —</option>
                        {scopeOptions.vendor.map(v => (
                          <option key={v.vendor_id} value={v.vendor_id}>{v.nama_vendor}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="dk-import-template-wrap">
                    <button
                      className="dk-btn-download-template"
                      onClick={handleDownloadTemplate}
                      disabled={!scopeReady}
                      title={scopeReady ? 'Unduh template Excel' : 'Pilih Tipe Karyawan atau Vendor dulu'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Download Template
                    </button>
                  </div>

                  <div className="dk-import-file-wrap">
                    <label className={`dk-import-file-label ${!scopeReady ? 'disabled' : ''}`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="12" y1="18" x2="12" y2="12" />
                        <line x1="9" y1="15" x2="12" y2="18" />
                        <line x1="15" y1="15" x2="12" y2="18" />
                      </svg>
                      <span>{importFile ? importFile.name : 'Pilih File Excel…'}</span>
                      <input
                        type="file"
                        accept=".xlsx,.csv"
                        onChange={handleImportFileChange}
                        disabled={!scopeReady}
                      />
                    </label>
                  </div>

                  <div className="dk-modal-footer" style={{ borderTop: 'none', padding: '0.5rem 0 0' }}>
                    <button className="dk-btn-cancel" onClick={closeImport}>Batal</button>
                    <button
                      className="dk-btn-save"
                      onClick={handleImportSubmit}
                      disabled={!scopeReady || !importFile || importing}
                    >
                      {importing ? 'Mengimpor…' : 'Import Antrean'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Tambah Antrian ── */}
      {addAntreanModal && (
        <div className="dk-overlay">
          <div className="dk-modal" style={{ maxWidth: '560px' }} onClick={e => e.stopPropagation()}>
            <div className="dk-modal-header">
              <div>
                <span className="app-subpage-breadcrumb">Fit to Work</span>
                <h2 className="dk-modal-title" style={{ margin: 0 }}>Tambah Antrian Pekerja</h2>
              </div>
              <button
                type="button"
                className="dk-modal-close"
                onClick={() => setAddAntreanModal(false)}
                title="Tutup"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveAddAntrean}>
              <div className="dk-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.82rem', color: '#475569', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📅 Tanggal Antrean:</span>
                  <strong style={{ color: '#0f172a' }}>{formatDateDisplay(selectedDate)}</strong>
                </div>

                {addError && (
                  <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#dc2626', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.84rem' }}>
                    {addError}
                  </div>
                )}

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Pilih Pekerja <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="dk-form-input"
                    style={{ marginBottom: '0.4rem' }}
                    placeholder="Ketik untuk mencari nama pekerja, vendor, dll..."
                    value={pekerjaFilterText}
                    onChange={e => setPekerjaFilterText(e.target.value)}
                  />

                  {allPekerjaLoading ? (
                    <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontSize: '0.82rem' }}>Memuat daftar pekerja...</div>
                  ) : (
                    <div
                      className="dk-worker-selection-list"
                      style={{
                        border: '1.5px solid #cbd5e1',
                        borderRadius: '8px',
                        maxHeight: '190px',
                        overflowY: 'auto',
                        background: '#fff',
                      }}
                    >
                      {filteredMasterPekerja.length === 0 ? (
                        <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.82rem' }}>
                          Tidak ada pekerja yang cocok
                        </div>
                      ) : (
                        filteredMasterPekerja.map(p => {
                          const inQueue = pekerjaList.some(q => q.pekerja_id === p.pekerja_id && q.status_antrean === 'menunggu');
                          const isSelected = String(selectedPekerjaId) === String(p.pekerja_id);

                          return (
                            <div
                              key={p.pekerja_id}
                              onClick={() => {
                                if (inQueue) return;
                                setSelectedPekerjaId(String(p.pekerja_id));
                                prefillAddFormFromPekerja();
                                setAddError('');
                              }}
                              style={{
                                padding: '0.65rem 0.9rem',
                                borderBottom: '1px solid #f1f5f9',
                                cursor: inQueue ? 'not-allowed' : 'pointer',
                                background: isSelected ? '#ffedd5' : inQueue ? '#f8fafc' : '#fff',
                                color: inQueue ? '#94a3b8' : isSelected ? '#c2410c' : '#1e293b',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                transition: 'background 0.15s',
                                fontWeight: isSelected ? 600 : 400,
                              }}
                              onMouseEnter={e => {
                                if (!inQueue && !isSelected) e.currentTarget.style.background = '#f8fafc';
                              }}
                              onMouseLeave={e => {
                                if (!inQueue && !isSelected) e.currentTarget.style.background = '#fff';
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                <div>
                                  <span style={{ fontWeight: 600, color: inQueue ? '#94a3b8' : isSelected ? '#ea580c' : '#0f172a' }}>
                                    {p.nama_pekerja}
                                  </span>{' '}
                                  {p.umur ? <span style={{ color: inQueue ? '#94a3b8' : '#64748b', fontSize: '0.78rem' }}>({p.umur} th)</span> : null}
                                </div>
                                <div style={{ fontSize: '0.76rem', color: inQueue ? '#94a3b8' : '#64748b' }}>
                                  <strong style={{ color: inQueue ? '#94a3b8' : '#334155' }}>
                                    {p.nama_vendor || p.vendor_nama || p.tipe_karyawan || p.karyawan_tipe || p.nama_asal || p.asal_nama || 'Pekerja'}
                                  </strong>
                                  {(p.nama_vendor || p.vendor_nama || p.tipe_karyawan || p.karyawan_tipe) && (p.nama_asal || p.asal_nama) ? ` (${p.nama_asal || p.asal_nama})` : ''}
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                {inQueue ? (
                                  <span style={{ color: '#ea580c', fontSize: '0.74rem', fontWeight: 600, background: '#fff7ed', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                                    Sudah di antrean
                                  </span>
                                ) : isSelected ? (
                                  <span style={{ color: '#ea580c', fontWeight: 700, fontSize: '0.82rem', background: '#fed7aa', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                                    ✓ Terpilih
                                  </span>
                                ) : (
                                  <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>
                                    Klik untuk pilih
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {selectedPekerjaObj && (
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.8rem 1rem', fontSize: '0.82rem', color: '#9a3412', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ea580c' }}>{selectedPekerjaObj.nama_pekerja}</div>
                    <div>Umur: <strong>{selectedPekerjaObj.umur ?? '—'} tahun</strong></div>
                    <div>Asal / Bagian: <strong>{selectedPekerjaObj.nama_vendor || selectedPekerjaObj.vendor_nama || selectedPekerjaObj.tipe_karyawan || selectedPekerjaObj.karyawan_tipe || selectedPekerjaObj.nama_asal || selectedPekerjaObj.asal_nama || '—'}</strong> {(selectedPekerjaObj.nama_vendor || selectedPekerjaObj.vendor_nama || selectedPekerjaObj.tipe_karyawan || selectedPekerjaObj.karyawan_tipe) && (selectedPekerjaObj.nama_asal || selectedPekerjaObj.asal_nama) ? `(${selectedPekerjaObj.nama_asal || selectedPekerjaObj.asal_nama})` : ''}</div>
                  </div>
                )}

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Jenis Pekerjaan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    className="dk-form-select"
                    name="jenis_pekerjaan"
                    value={addForm.jenis_pekerjaan}
                    onChange={handleAddFormChange}
                  >
                    <option value="">— Pilih Jenis —</option>
                    {jenisPekerjaanOptions.map(o => (
                      <option key={o.pekerjaan_id} value={o.jenis_pekerjaan}>{o.jenis_pekerjaan}</option>
                    ))}
                  </select>
                </div>

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Nama Pekerjaan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="dk-form-input"
                    name="nama_pekerjaan"
                    placeholder="Contoh: Inspeksi Atap"
                    value={addForm.nama_pekerjaan}
                    onChange={handleAddFormChange}
                  />
                </div>

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Deskripsi Pekerjaan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="dk-form-input"
                    name="deskripsi_pekerjaan"
                    placeholder="Deskripsi pekerjaan"
                    value={addForm.deskripsi_pekerjaan}
                    onChange={handleAddFormChange}
                  />
                </div>

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Area Kerja <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="dk-form-input"
                    name="area_kerja"
                    list="dk-area-kerja-options"
                    placeholder="Contoh: Boiler"
                    value={addForm.area_kerja}
                    onChange={handleAddFormChange}
                  />
                  <datalist id="dk-area-kerja-options">
                    {areaKerjaOptions.map((a, i) => (
                      <option key={`${a}-${i}`} value={a} />
                    ))}
                  </datalist>
                </div>

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Nama Safety (EHFS) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    className="dk-form-select"
                    name="nama_safety"
                    value={addForm.nama_safety}
                    onChange={handleAddFormChange}
                  >
                    <option value="EHFS">EHFS</option>
                    {safetyOptions
                      .filter(s => (s.nama_lengkap || '') !== 'EHFS')
                      .map(s => (
                        <option key={s.user_id} value={s.nama_lengkap}>{s.nama_lengkap}</option>
                      ))}
                  </select>
                </div>

                <div className="dk-form-group">
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Catatan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    className="dk-form-input"
                    placeholder="Contoh: Pekerja tambahan mendadak..."
                    value={addCatatan}
                    onChange={e => setAddCatatan(e.target.value)}
                  />
                </div>
              </div>

              <div className="dk-modal-footer">
                <button
                  type="button"
                  className="dk-btn-cancel"
                  onClick={() => setAddAntreanModal(false)}
                  disabled={addSaving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="dk-btn-save"
                  disabled={addSaving || !selectedPekerjaId}
                >
                  {addSaving ? 'Menambahkan…' : 'Tambahkan ke Antrian'}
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
