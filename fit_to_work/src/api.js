/**
 * api.js — Lapisan terpusat untuk komunikasi dengan FastAPI backend
 * Semua request melalui proxy Vite → http://localhost:9210
 */

// ── Token helpers ─────────────────────────────────────────────
export const getToken = () => sessionStorage.getItem('token');
export const getUser  = () => JSON.parse(sessionStorage.getItem('user') || 'null');
export const getRole  = () => sessionStorage.getItem('role');

export function saveSession({ token, user }) {
  sessionStorage.setItem('token', token);
  sessionStorage.setItem('user', JSON.stringify(user));
  sessionStorage.setItem('role', user.role);
  sessionStorage.setItem('userName', user.nama_lengkap);
}

export function clearSession() {
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');
  sessionStorage.removeItem('role');
  sessionStorage.removeItem('userName');
}

// ── Base fetch dengan Authorization header otomatis ───────────
async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(path, { ...options, headers });

  if (res.status === 401) {
    clearSession();
    window.location.href = '/';
    throw new Error('Sesi berakhir. Silakan login ulang.');
  }

  return res;
}

// ── AUTH ──────────────────────────────────────────────────────
export async function login(namaLengkap, password) {
  const res = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nama_lengkap: namaLengkap, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Login gagal.');
  return data; // { access_token, token_type, user }
}

export async function getMe() {
  const res = await apiFetch('/auth/me');
  if (!res.ok) throw new Error('Gagal mengambil data user.');
  return res.json();
}

// ── LOOKUP / DATA MASTER ──────────────────────────────────────
export async function getAsal()      { return (await apiFetch('/lookup/asal')).json(); }
export async function getKaryawan()  { return (await apiFetch('/lookup/karyawan')).json(); }
export async function getVendor()    { return (await apiFetch('/lookup/vendor')).json(); }
export async function getPekerjaan() { return (await apiFetch('/lookup/pekerjaan')).json(); }

// ── PEKERJA ───────────────────────────────────────────────────
export async function listPekerja(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/pekerja${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data pekerja.');
  return res.json();
}

export async function getPekerja(id) {
  const res = await apiFetch(`/pekerja/${id}`);
  if (!res.ok) throw new Error('Pekerja tidak ditemukan.');
  return res.json();
}

export async function createPekerja(body) {
  const res = await apiFetch('/pekerja', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal menambah pekerja.');
  return data;
}

export async function updatePekerja(id, body) {
  const res = await apiFetch(`/pekerja/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal mengupdate pekerja.');
  return data;
}

export async function deletePekerja(id) {
  const res = await apiFetch(`/pekerja/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Gagal menghapus pekerja.');
}

// ── KESEHATAN ─────────────────────────────────────────────────
export async function listKesehatan() {
  const res = await apiFetch('/kesehatan');
  if (!res.ok) throw new Error('Gagal mengambil data kesehatan.');
  return res.json();
}

export async function getKesehatan(id) {
  const res = await apiFetch(`/kesehatan/${id}`);
  if (!res.ok) throw new Error('Data kesehatan tidak ditemukan.');
  return res.json();
}

export async function getKesehatanByPekerja(pekerjaId) {
  const res = await apiFetch(`/kesehatan/pekerja/${pekerjaId}`);
  if (!res.ok) throw new Error('Gagal mengambil data kesehatan pekerja.');
  return res.json();
}

export async function createKesehatan(body) {
  const res = await apiFetch('/kesehatan', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal menyimpan data kesehatan.');
  return data;
}

export async function updateKesehatan(id, body) {
  const res = await apiFetch(`/kesehatan/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal mengupdate data kesehatan.');
  return data;
}

export async function deleteKesehatan(id) {
  const res = await apiFetch(`/kesehatan/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Gagal menghapus data kesehatan.');
}

// ── REKAP ─────────────────────────────────────────────────────
export async function listRekap(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/rekap${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data rekap.');
  return res.json();
}

export async function getRekapSummary(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/rekap/summary${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil ringkasan rekap.');
  return res.json();
}

export async function getRekapByPekerja(pekerjaId) {
  const res = await apiFetch(`/rekap/${pekerjaId}`);
  if (!res.ok) throw new Error('Data rekap pekerja tidak ditemukan.');
  return res.json();
}
