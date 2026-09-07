/**
 * api.js - Lapisan terpusat untuk komunikasi dengan backend
 * Terintegrasi dengan customFetch terpusat
 */
import { customFetch } from '../../api/fetchWrapper';

// --- Token helpers -------------------------------------------â”€
export const getToken = () => localStorage.getItem('token');
export const getUser  = () => JSON.parse(localStorage.getItem('user') || 'null');
export const getRole  = () => localStorage.getItem('role');

export function saveSession({ token, user }) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('role', user.role);
  localStorage.setItem('userName', user.nama_lengkap);
}

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('role');
  localStorage.removeItem('userName');
}

// --- Base fetch terpusat melalui customFetch -----------
async function apiFetch(path, options = {}) {
  const res = await customFetch(path, options);

  if (res.status === 401) {
    throw new Error('Sesi berakhir. Silakan login ulang.');
  }

  return res;
}

// --- AUTH ----------------------------------------------------
export async function login(namaLengkap, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nama_lengkap: namaLengkap, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Login gagal.');
  return data; // { access_token, token_type, user }
}

export async function getMe() {
  const res = await apiFetch('/api/auth/me');
  if (!res.ok) throw new Error('Gagal mengambil data user.');
  return res.json();
}

// --- LOOKUP / DATA MASTER ------------------------------------
export async function getAsal()      { return (await apiFetch('/api/fittowork/lookup/asal')).json(); }
export async function getKaryawan()  { return (await apiFetch('/api/fittowork/lookup/karyawan')).json(); }
export async function getVendor()    { return (await apiFetch('/api/fittowork/lookup/vendor')).json(); }
export async function getPekerjaan() { return (await apiFetch('/api/fittowork/lookup/pekerjaan')).json(); }

// --- PEKERJA -------------------------------------------------
export async function listPekerja(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/api/fittowork/pekerja${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data pekerja.');
  return res.json();
}

export async function getPekerja(id) {
  const res = await apiFetch(`/api/fittowork/pekerja/${id}`);
  if (!res.ok) throw new Error('Pekerja tidak ditemukan.');
  return res.json();
}

export async function createPekerja(body) {
  const res = await apiFetch('/api/fittowork/pekerja', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal menambah pekerja.');
  return data;
}

export async function updatePekerja(id, body) {
  const res = await apiFetch(`/api/fittowork/pekerja/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal mengupdate pekerja.');
  return data;
}

export async function deletePekerja(id) {
  const res = await apiFetch(`/api/fittowork/pekerja/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Gagal menghapus pekerja.');
}

export async function downloadPekerjaTemplate() {
  const res = await apiFetch('/api/fittowork/pekerja/template');
  if (!res.ok) throw new Error('Gagal mengunduh template pekerja.');
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template_Import_Pekerja.xlsx';
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export async function importPekerjaExcel(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiFetch('/api/fittowork/pekerja/import', {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error?.message || data.detail || 'Gagal mengimpor data pekerja.');
  }
  return data;
}

// --- KESEHATAN -----------------------------------------------
export async function listKesehatan() {
  const res = await apiFetch('/api/fittowork/kesehatan');
  if (!res.ok) throw new Error('Gagal mengambil data kesehatan.');
  return res.json();
}

export async function getKesehatan(id) {
  const res = await apiFetch(`/api/fittowork/kesehatan/${id}`);
  if (!res.ok) throw new Error('Data kesehatan tidak ditemukan.');
  return res.json();
}

export async function getKesehatanByPekerja(pekerjaId) {
  const res = await apiFetch(`/api/fittowork/kesehatan/pekerja/${pekerjaId}`);
  if (!res.ok) throw new Error('Gagal mengambil data kesehatan pekerja.');
  return res.json();
}

export async function createKesehatan(body) {
  const res = await apiFetch('/api/fittowork/kesehatan', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal menyimpan data kesehatan.');
  return data;
}

export async function updateKesehatan(id, body) {
  const res = await apiFetch(`/api/fittowork/kesehatan/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Gagal mengupdate data kesehatan.');
  return data;
}

export async function deleteKesehatan(id) {
  const res = await apiFetch(`/api/fittowork/kesehatan/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Gagal menghapus data kesehatan.');
}

export async function listRekap(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/api/fittowork/rekap${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data rekap.');
  return res.json();
}

export async function getRekapSummary(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/api/fittowork/rekap/summary${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil ringkasan rekap.');
  return res.json();
}

export async function getRekapByPekerja(pekerjaId) {
  const res = await apiFetch(`/api/fittowork/kesehatan/pekerja/${pekerjaId}`);
  if (!res.ok) throw new Error('Data kesehatan pekerja tidak ditemukan.');
  return res.json();
}

