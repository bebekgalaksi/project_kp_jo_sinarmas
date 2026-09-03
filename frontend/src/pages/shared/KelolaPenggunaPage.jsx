import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './KelolaPenggunaPage.css';

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function ConfirmDeleteModal({ user, onConfirm, onClose, deleting }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="kp-modal-overlay" onClick={onClose}>
      <div className="kp-modal kp-modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="kp-modal-header">
          <h3 className="kp-modal-title kp-modal-title-danger">Hapus User</h3>
          <button className="kp-modal-close" onClick={onClose} aria-label="Tutup">x</button>
        </div>
        <div className="kp-modal-body">
          <div className="kp-delete-warning">
            <div className="kp-delete-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" /><path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </div>
            <p className="kp-delete-text">
              Apakah Anda yakin ingin menghapus user <strong>{user?.nama_lengkap}</strong>?
            </p>
            <p className="kp-delete-subtext">Tindakan ini tidak dapat dibatalkan.</p>
          </div>
        </div>
        <div className="kp-modal-footer">
          <button className="kp-btn kp-btn-ghost" onClick={onClose} disabled={deleting}>Batal</button>
          <button
            id="kp-confirm-delete-btn"
            className="kp-btn kp-btn-danger"
            onClick={onConfirm}
            disabled={deleting}
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Modal Tambah / Edit User --- */
function UserModal({ mode, initialData, onSave, onClose }) {
  const [namaLengkap, setNamaLengkap] = useState(initialData?.nama_lengkap || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(initialData?.role || 'ftw_petugas_medis');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isEdit = mode === 'edit';

  const handleSave = async () => {
    if (!namaLengkap.trim()) { setError('Nama lengkap wajib diisi.'); return; }
    if (!isEdit && !password.trim()) { setError('Password wajib diisi untuk user baru.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({
        user_id: initialData?.user_id,
        nama_lengkap: namaLengkap.trim(),
        email: email.trim(),
        password: password,
        role: role,
      });
    } catch (e) {
      setError(e.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const ROLES = [
    { value: 'master', label: 'Master (Superadmin)' },
    { value: 'ftw_petugas_medis', label: 'Petugas Medis' },
    { value: 'ftw_ehfs', label: 'EHFS' },
    { value: 'ftw_safety', label: 'Safety' },
  ];

  return (
    <div className="kp-modal-overlay" onClick={onClose}>
      <div className="kp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="kp-modal-header">
          <h3 className="kp-modal-title">
            {isEdit ? 'Edit Data User' : 'Tambah User Baru'}
          </h3>
          <button className="kp-modal-close" onClick={onClose} aria-label="Tutup">x</button>
        </div>

        <div className="kp-modal-body">
          {/* User ID (readonly saat edit) */}
          {isEdit && (
            <div className="kp-field">
              <label className="kp-label">USER ID</label>
              <input
                type="text"
                className="kp-input"
                value={initialData?.user_id ?? ''}
                disabled
              />
            </div>
          )}

          {/* Nama Lengkap */}
          <div className="kp-field">
            <label className="kp-label">
              NAMA LENGKAP <span className="kp-required">*</span>
            </label>
            <input
              type="text"
              className="kp-input"
              placeholder="Masukkan nama lengkap"
              value={namaLengkap}
              onChange={(e) => { setNamaLengkap(e.target.value); setError(''); }}
              autoFocus={!isEdit}
            />
          </div>

          {/* Email */}
          <div className="kp-field">
            <label className="kp-label">EMAIL</label>
            <input
              type="email"
              className="kp-input"
              placeholder="contoh@email.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
            />
          </div>

          {/* Password */}
          <div className="kp-field">
            <label className="kp-label">
              PASSWORD {!isEdit && <span className="kp-required">*</span>}
            </label>
            <input
              type="password"
              className="kp-input"
              placeholder={isEdit ? 'Kosongkan jika tidak ingin mengubah' : 'Masukkan password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
            />
            {isEdit && (
              <span className="kp-input-hint">
                Biarkan kosong jika tidak ingin mengubah password.
              </span>
            )}
          </div>

          {/* Role - tampil di add MAUPUN edit */}
          <div className="kp-field">
            <label className="kp-label">ROLE <span className="kp-required">*</span></label>
            <select
              className="kp-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {ROLES.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>

          {error && <div className="kp-modal-error">{error}</div>}
        </div>

        <div className="kp-modal-footer">
          <button className="kp-btn kp-btn-ghost" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button
            id={isEdit ? 'kp-save-edit-btn' : 'kp-save-add-btn'}
            className="kp-btn kp-btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Tambah User'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function KelolaPenggunaPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useContext(AuthContext);

  const storedRole = (sessionStorage.getItem('userRole') || sessionStorage.getItem('role') || localStorage.getItem('role') || '').toLowerCase();
  const isSuperadmin = Boolean(
    user?.roles?.includes('superadmin') ||
    user?.role?.toLowerCase() === 'master' ||
    user?.role?.toLowerCase() === 'superadmin' ||
    storedRole === 'master' ||
    storedRole === 'superadmin'
  );

  // Guard: hanya superadmin (tunggu authLoading selesai sebelum redirect)
  useEffect(() => {
    if (!authLoading && !isSuperadmin) {
      navigate('/select-module', { replace: true });
    }
  }, [isSuperadmin, authLoading, navigate]);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const size = 10;
  const [totalCount, setTotalCount] = useState(0);

  const [modal, setModal] = useState(null);       // null | { mode: 'add'|'edit', data }
  const [deleteTarget, setDeleteTarget] = useState(null);       // user to delete
  const [deleting, setDeleting] = useState(false);

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);
    return () => clearTimeout(handler);
  }, [search]);

  // Reset page to 1 on search
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  /* -- Fetch -- */
  const fetchUsers = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const q = new URLSearchParams({ page, size });
      if (debouncedSearch) q.append('search', debouncedSearch);

      const res = await fetch(`/api/admin/users?${q.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || json.error?.message || 'Gagal memuat data user.');

      setUsers(json.data || []);
      setTotalCount(json.total || 0);
    } catch (e) {
      setFetchError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperadmin) {
      fetchUsers();
    }
  }, [page, debouncedSearch, isSuperadmin]);

  const totalUsers = totalCount;
  const totalMaster = users.filter(u => u.role === 'master' || u.roles?.includes('superadmin') || u.nama_lengkap === 'master').length;
  const totalMedis = users.filter(u => u.roles?.includes('ftw_petugas_medis') || u.role === 'Petugas Medis').length;
  const totalSupervisor = users.filter(u => u.roles?.includes('ins_supervisor') || u.roles?.includes('ftw_ehfs') || u.role === 'Supervisor').length;

  const handleSave = async (formData) => {
    if (modal.mode === 'add') {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_lengkap: formData.nama_lengkap,
          email: formData.email,
          password: formData.password,
          role: formData.role,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Gagal menambah user.');
    } else {
      const res = await fetch(`/api/admin/users/${formData.user_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_lengkap: formData.nama_lengkap,
          email: formData.email,
          password: formData.password || null,
          role: formData.role,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Gagal memperbarui user.');
    }
    setModal(null);
    await fetchUsers();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.user_id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Gagal menghapus user.');
      setDeleteTarget(null);
      await fetchUsers();
    } catch (e) {
      setFetchError(e.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'sans-serif', color: '#64748b' }}>Memuat...</div>;
  }

  if (!isSuperadmin) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'sans-serif', gap: '1rem', background: '#f8fafc' }}>
        <h2 style={{ color: '#0f172a', margin: 0 }}>Akses Terbatas</h2>
        <p style={{ color: '#64748b', margin: 0 }}>Hanya akun Master (Superadmin) yang dapat mengakses Kelola Pengguna.</p>
        <button
          onClick={() => navigate('/select-module')}
          style={{ padding: '0.6rem 1.2rem', background: '#f97316', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
        >
          Kembali ke Pilih Modul
        </button>
      </div>
    );
  }

  return (
    <div className="kp-root">
      <header className="kp-header">
        <button className="kp-back-btn" id="kp-back-btn" onClick={() => navigate('/select-module')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 5 5 12 12 19" />
          </svg>
          Kembali
        </button>

        <div className="kp-header-center">
          <img src="/sinarmas_logo_head.webp" alt="Sinarmas" className="kp-header-logo" />
          <h1 className="kp-header-title">Kelola Pengguna</h1>
        </div>

        <span className="kp-master-badge">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
          Master
        </span>
      </header>

      {/* -- Main -- */}
      <main className="kp-main">

        {/* Toolbar */}
        <div className="kp-toolbar">
          <div>
            <h2 className="kp-page-title">Manajemen User</h2>
            <p className="kp-page-subtitle">Kelola data akun pengguna aplikasi inspeksi.</p>
          </div>
          <div className="kp-toolbar-right">
            <div className="kp-search-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="kp-search-input"
                type="text"
                className="kp-search"
                placeholder="Cari nama, email, role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              id="kp-add-user-btn"
              className="kp-add-btn"
              onClick={() => setModal({ mode: 'add', data: null })}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Tambah User
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="kp-stats">
          <div className="kp-stat-card">
            <div className="kp-stat-icon orange">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalUsers}</div>
              <div className="kp-stat-lbl">Total User</div>
            </div>
          </div>
          <div className="kp-stat-card">
            <div className="kp-stat-icon blue">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalMaster}</div>
              <div className="kp-stat-lbl">Master</div>
            </div>
          </div>
          <div className="kp-stat-card">
            <div className="kp-stat-icon green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalMedis}</div>
              <div className="kp-stat-lbl">Petugas Medis</div>
            </div>
          </div>
        </div>

        {/* Error */}
        {fetchError && (
          <div className="kp-error-bar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {fetchError}
          </div>
        )}

        {/* Table Card */}
        <div className="kp-table-card">
          <div className="kp-table-header">
            <span className="kp-table-header-title">Daftar Pengguna</span>
            <span className="kp-table-count">Menampilkan {users.length} dari {totalCount} pengguna</span>
          </div>

          <div className="kp-table-wrap">
            {loading ? (
              <div className="kp-loading">
                <div className="kp-spinner" />
                Memuat data pengguna...
              </div>
            ) : users.length === 0 ? (
              <div className="kp-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <p className="kp-empty-text">
                  {search ? 'Tidak ada user yang cocok dengan pencarian.' : 'Belum ada data pengguna.'}
                </p>
              </div>
            ) : (
              <table className="kp-table">
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Nama Lengkap</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.user_id}>
                      <td>
                        <span className="kp-uid">#{user.user_id}</span>
                      </td>
                      <td>
                        <div className="kp-name-cell">
                          <div className="kp-avatar">{getInitials(user.nama_lengkap)}</div>
                          <span className="kp-name-text">{user.nama_lengkap}</span>
                        </div>
                      </td>
                      <td style={{ color: '#64748b' }}>{user.email || '-'}</td>
                      <td>
                        <span className={`kp-role-pill ${(user.roles && user.roles[0]) || user.role || 'User'}`}>
                          {user.role || (user.roles && user.roles.map(r => r === 'superadmin' ? 'Master' : r.replace('ftw_', '').replace('ins_', '')).join(', ')) || 'User'}
                        </span>
                      </td>
                      <td>
                        <div className="kp-action-group">
                          <button
                            id={`kp-edit-btn-${user.user_id}`}
                            className="kp-edit-btn"
                            onClick={() => setModal({ mode: 'edit', data: user })}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                            Edit
                          </button>
                          <button
                            id={`kp-delete-btn-${user.user_id}`}
                            className="kp-delete-btn"
                            onClick={() => setDeleteTarget(user)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6" /><path d="M14 11v6" />
                            </svg>
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Controls */}
          {totalCount > size && (
            <div className="kp-pagination">
              <button
                className="kp-btn kp-btn-ghost"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Prev
              </button>
              <span className="kp-page-info">Halaman {page} dari {Math.ceil(totalCount / size)}</span>
              <button
                className="kp-btn kp-btn-ghost"
                onClick={() => setPage(p => p + 1)}
                disabled={page >= Math.ceil(totalCount / size)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </main>

      {modal && (
        <UserModal
          mode={modal.mode}
          initialData={modal.data}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          user={deleteTarget}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
          deleting={deleting}
        />
      )}
    </div>
  );
}

