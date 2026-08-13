import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getToken, clearSession } from './api';
import './KelolaPenggunaPage.css';

/* ─── Helper: inisial avatar ─── */
function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/* ─── Konfirmasi Hapus ─── */
function ConfirmDeleteModal({ user, onConfirm, onClose, deleting }) {
  return (
    <div className="kp-modal-overlay" onClick={onClose}>
      <div className="kp-modal kp-modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="kp-modal-header">
          <h3 className="kp-modal-title kp-modal-title-danger">Hapus User</h3>
          <button className="kp-modal-close" onClick={onClose} aria-label="Tutup">✕</button>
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
            {deleting ? 'Menghapus…' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal Tambah / Edit User ─── */
function UserModal({ mode, initialData, onSave, onClose }) {
  const [namaLengkap, setNamaLengkap] = useState(initialData?.nama_lengkap || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(initialData?.role || 'Inspektor');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
    { value: 'master', label: 'Master' },
    { value: 'petugas_medis', label: 'Petugas Medis' },
    { value: 'ehfs', label: 'EHFS' },
    { value: 'safety', label: 'Safety' },
  ];

  return (
    <div className="kp-modal-overlay" onClick={onClose}>
      <div className="kp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="kp-modal-header">
          <h3 className="kp-modal-title">
            {isEdit ? 'Edit Data User' : 'Tambah User Baru'}
          </h3>
          <button className="kp-modal-close" onClick={onClose} aria-label="Tutup">✕</button>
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

          {/* Role — tampil di add MAUPUN edit */}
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
            {saving ? 'Menyimpan…' : isEdit ? 'Simpan Perubahan' : 'Tambah User'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Halaman Utama ─── */
export default function KelolaPenggunaPage() {
  const navigate = useNavigate();
  const userRole = (sessionStorage.getItem('role') || '').toLowerCase();

  const handleSignOut = () => {
    clearSession();
    navigate('/', { replace: true });
  };

  // Guard: hanya role master
  useEffect(() => {
    if (userRole !== 'master') {
      navigate('/home', { replace: true });
    }
  }, [userRole, navigate]);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);       // null | { mode: 'add'|'edit', data }
  const [deleteTarget, setDeleteTarget] = useState(null);       // user to delete
  const [deleting, setDeleting] = useState(false);

  /* ── Fetch ── */
  const fetchUsers = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const token = getToken();
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Gagal memuat data user.');
      setUsers(Array.isArray(json) ? json : (json.data || []));
    } catch (e) {
      setFetchError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  /* ── Filter ── */
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return users;
    return users.filter(u =>
      (u.nama_lengkap || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      String(u.user_id).includes(q) ||
      (u.role || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  /* ── Stats ── */
  const totalUsers = users.length;
  const totalEhfs = users.filter(u => u.role === 'ehfs').length;
  const totalSafety = users.filter(u => u.role === 'safety').length;
  const totalPetugasMedis = users.filter(u => u.role === 'petugas_medis').length;

  /* ── CREATE / UPDATE handler ── */
  const handleSave = async (formData) => {
    const token = getToken();
    if (modal.mode === 'add') {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
      const res = await fetch(`/api/users/${formData.user_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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

  /* ── DELETE handler ── */
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const token = getToken();
      const res = await fetch(`/api/users/${deleteTarget.user_id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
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

  if (userRole !== 'master') return null;

  return (
    <div className="kp-root">
      {/* ── Header ── */}
      <header className="kp-header">
        <span className="kp-brand">SINARMAS</span>
        <div className="kp-header-right">
          <span className="kp-user-name">{sessionStorage.getItem('userName') || '-'}</span>
          <button className="kp-signout-btn" onClick={handleSignOut}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="kp-main">
        {/* Page Header */}
        <div className="kp-page-header">
          <div>
            <button className="kp-back-btn" id="kp-back-btn" onClick={() => navigate('/home')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Kembali
            </button>
          </div>
        </div>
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
                placeholder="Cari nama, email, role…"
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
          {/* EHFS */}
          <div className="kp-stat-card">
            <div className="kp-stat-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalEhfs}</div>
              <div className="kp-stat-lbl">EHFS</div>
            </div>
          </div>
          {/* Safety */}
          <div className="kp-stat-card">
            <div className="kp-stat-icon orange">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalSafety}</div>
              <div className="kp-stat-lbl">Safety</div>
            </div>
          </div>
          <div className="kp-stat-card">
            <div className="kp-stat-icon green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <div>
              <div className="kp-stat-val">{totalPetugasMedis}</div>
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
            <span className="kp-table-count">{filtered.length} pengguna</span>
          </div>

          <div className="kp-table-wrap">
            {loading ? (
              <div className="kp-loading">
                <div className="kp-spinner" />
                Memuat data pengguna…
              </div>
            ) : filtered.length === 0 ? (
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
                  {filtered.map((user) => (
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
                      <td style={{ color: '#64748b' }}>{user.email || '—'}</td>
                      <td>
                        <span className={`kp-role-pill ${user.role || 'User'}`}>
                          {user.role || 'User'}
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
        </div>
      </main>

      {/* ── Modal Add/Edit ── */}
      {modal && (
        <UserModal
          mode={modal.mode}
          initialData={modal.data}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      {/* ── Modal Konfirmasi Hapus ── */}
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
