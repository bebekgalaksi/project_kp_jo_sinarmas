/**
 * api.js - Lapisan terpusat untuk komunikasi dengan FastAPI backend
 * Semua request melalui proxy Vite -> http://localhost:9210
 */

// --- Base path -------------------------------------------------
// App is deployed under /ehfs/fittowork/ on Apache, so every API call must be
// prefixed with the Vite BASE_URL. BASE_URL is '/ehfs/fittowork/' -> '/ehfs/fittowork/api'.
const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const withBase = (path) => (path.startsWith('/api') ? `${APP_BASE}${path}` : path);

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

// --- Server date helper (WIB, Asia/Jakarta) ------------------
let _serverDate = null;
export const getServerDate = () => _serverDate;

// --- Base fetch dengan Authorization header otomatis -----------
async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(withBase(path), { ...options, headers });
  const serverDate = res.headers.get('X-Server-Date');
  if (serverDate && /^\d{4}-\d{2}-\d{2}$/.test(serverDate)) {
    _serverDate = serverDate;
  }

  if (res.status === 401) {
    clearSession();
    if (!window.location.pathname.endsWith('/login')) {
      window.location.href = `${APP_BASE}/login`;
    }
    throw new Error('Sesi berakhir. Silakan login ulang.');
  }

  return res;
}

// --- AUTH ----------------------------------------------------
export async function login(namaLengkap, password) {
  const res = await fetch(withBase('/api/auth/login'), {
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
let _lookupCache = null;
let _lookupCacheTime = 0;
const LOOKUP_CACHE_TTL = 60 * 1000; // 60 seconds cache

export function clearLookupCache() {
  _lookupCache = null;
  _lookupCacheTime = 0;
}

export async function getAllLookups(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && _lookupCache && (now - _lookupCacheTime < LOOKUP_CACHE_TTL)) {
    return _lookupCache;
  }
  const res = await apiFetch('/api/fittowork/lookup/all');
  if (!res.ok) throw new Error('Gagal mengambil data lookup master.');
  const data = await res.json();
  _lookupCache = data;
  _lookupCacheTime = now;
  return data;
}

export async function getAsal()      { return (await apiFetch('/api/fittowork/lookup/asal')).json(); }
export async function getKaryawan()  { return (await apiFetch('/api/fittowork/lookup/karyawan')).json(); }
export async function getVendor()    { return (await apiFetch('/api/fittowork/lookup/vendor')).json(); }
export async function getPekerjaan() { return (await apiFetch('/api/fittowork/lookup/pekerjaan')).json(); }
export async function getSafetyUsers() { return (await apiFetch('/api/fittowork/lookup/safety')).json(); }
export async function getPetugasMedisUsers() { return (await apiFetch('/api/fittowork/lookup/medis')).json(); }
export async function getAreaKerja() { return (await apiFetch('/api/fittowork/lookup/area')).json(); }

// --- LIST RESPONSE NORMALIZER --------------------------------
// Backend mengembalikan { data, total, page, size } saat parameter
// page/size dikirim, atau array biasa (legacy) bila tidak. Helper ini
// menyeragamkan keduanya agar pemanggil selalu menerima objek yang sama.
export function unwrapList(res) {
  if (Array.isArray(res)) {
    return { data: res, total: res.length, page: 1, size: res.length, paginated: false };
  }
  return {
    data: res?.data || [],
    total: res?.total ?? 0,
    page: res?.page ?? 1,
    size: res?.size ?? 0,
    paginated: true,
  };
}

// --- PEKERJA -------------------------------------------------
export async function listPekerja(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  const res = await apiFetch(`/api/fittowork/pekerja${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data pekerja.');
  return unwrapList(await res.json());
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
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal menambah pekerja.');
  return data;
}

export async function updatePekerja(id, body) {
  const res = await apiFetch(`/api/fittowork/pekerja/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal mengupdate pekerja.');
  return data;
}

export async function deletePekerja(id) {
  const res = await apiFetch(`/api/fittowork/pekerja/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error?.message || 'Gagal menghapus pekerja.');
  }
}

// --- IMPORT / TEMPLATE PEKERJA -----------------------------
export async function downloadTemplatePekerja(tipe) {
  const token = getToken();
  const res = await fetch(withBase(`/api/fittowork/pekerja/template?tipe=${encodeURIComponent(tipe)}`), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error?.message || 'Gagal mengunduh template.');
  }
  const blob = await res.blob();

  // Pakai nama file dari server ( Template_Import_Pekerja_[Vendor|Karyawan]_[tanggal].xlsx )
  // bila tersedia; fallback ke nama default.
  let filename = `Template_Import_Pekerja_${tipe === 'vendor' ? 'Vendor' : 'Karyawan'}.xlsx`;
  const cd = res.headers.get('Content-Disposition') || '';
  const star = cd.match(/filename\*=UTF-8''([^;]+)/i);
  const plain = cd.match(/filename="?([^";]+)"?/i);
  if (star && star[1]) {
    try { filename = decodeURIComponent(star[1]); } catch { /* pakai plain */ }
  } else if (plain && plain[1]) {
    filename = plain[1];
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importPekerja(file) {
  const token = getToken();
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(withBase('/api/fittowork/pekerja/import'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal mengimpor data pekerja.');
  return data; // { success, imported, errors, message }
}

// --- MASTER DATA: VENDOR & TIPE KARYAWAN -------------------
async function parseError(res, fallback) {
  const data = await res.json().catch(() => null);
  return data?.error?.message || data?.message || fallback;
}

export async function listMasterVendors() {
  const res = await apiFetch('/api/fittowork/master/vendor');
  if (!res.ok) throw new Error('Gagal mengambil daftar vendor.');
  return res.json();
}

export async function createVendor(nama_vendor) {
  const res = await apiFetch('/api/fittowork/master/vendor', {
    method: 'POST',
    body: JSON.stringify({ nama_vendor }),
  });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal menambah vendor.'));
  clearLookupCache();
  return res.json();
}

export async function updateVendor(id, nama_vendor) {
  const res = await apiFetch(`/api/fittowork/master/vendor/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ nama_vendor }),
  });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal mengupdate vendor.'));
  clearLookupCache();
  return res.json();
}

export async function deleteVendor(id) {
  const res = await apiFetch(`/api/fittowork/master/vendor/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal menghapus vendor.'));
  clearLookupCache();
  return res.json();
}

export async function listMasterKaryawan() {
  const res = await apiFetch('/api/fittowork/master/karyawan');
  if (!res.ok) throw new Error('Gagal mengambil daftar tipe karyawan.');
  return res.json();
}

export async function createKaryawan(tipe_karyawan) {
  const res = await apiFetch('/api/fittowork/master/karyawan', {
    method: 'POST',
    body: JSON.stringify({ tipe_karyawan }),
  });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal menambah tipe karyawan.'));
  clearLookupCache();
  return res.json();
}

export async function updateKaryawan(id, tipe_karyawan) {
  const res = await apiFetch(`/api/fittowork/master/karyawan/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ tipe_karyawan }),
  });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal mengupdate tipe karyawan.'));
  clearLookupCache();
  return res.json();
}

export async function deleteKaryawan(id) {
  const res = await apiFetch(`/api/fittowork/master/karyawan/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await parseError(res, 'Gagal menghapus tipe karyawan.'));
  clearLookupCache();
  return res.json();
}

// --- KESEHATAN -----------------------------------------------
export async function listKesehatan(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  const res = await apiFetch(`/api/fittowork/kesehatan${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data kesehatan.');
  return unwrapList(await res.json());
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

// --- ANTREAN KESEHATAN ---------------------------------------
// Antrean pekerja yang harus diperiksa kesehatannya. Di-reset harian
// berdasarkan `tanggal`; hanya pekerja hasil Import Excel yang masuk antrean.
export async function listAntrean(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  const res = await apiFetch(`/api/fittowork/antrean${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data antrean.');
  return unwrapList(await res.json());
}

export async function getAntreanSummary(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  const res = await apiFetch(`/api/fittowork/antrean/summary${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil ringkasan antrean.');
  return res.json();
}

// Opsi scope: hanya Tipe Karyawan / Vendor yang sudah punya data pekerja.
export async function getAntreanScopeOptions() {
  const res = await apiFetch('/api/fittowork/antrean/scope-options');
  if (!res.ok) throw new Error('Gagal mengambil pilihan Karyawan/Vendor.');
  return res.json(); // { karyawan: [...], vendor: [...] }
}

// scope = { type: 'karyawan' | 'vendor', id: number }
function scopeQuery({ type, id } = {}) {
  const qs = new URLSearchParams();
  if (type) qs.set('scope_type', type);
  if (id != null && id !== '') qs.set('scope_id', String(id));
  return qs.toString();
}

export async function downloadTemplateAntrean(scope) {
  const token = getToken();
  const qs = scopeQuery(scope);
  const res = await fetch(withBase(`/api/fittowork/antrean/template${qs ? `?${qs}` : ''}`), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error?.message || 'Gagal mengunduh template antrean.');
  }
  const blob = await res.blob();

  // Pakai nama file dari server ( [nama_vendor]_[tanggal].xlsx ) bila tersedia;
  // fallback ke nama default bila header tidak terbaca.
  let filename = 'template_import_antrean.xlsx';
  const cd = res.headers.get('Content-Disposition') || '';
  const star = cd.match(/filename\*=UTF-8''([^;]+)/i);
  const plain = cd.match(/filename="?([^";]+)"?/i);
  if (star && star[1]) {
    try { filename = decodeURIComponent(star[1]); } catch { /* pakai plain */ }
  } else if (plain && plain[1]) {
    filename = plain[1];
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importAntrean(file, scope) {
  const token = getToken();
  const formData = new FormData();
  formData.append('file', file);
  if (scope?.type) formData.append('scope_type', scope.type);
  if (scope?.id != null && scope?.id !== '') formData.append('scope_id', String(scope.id));
  const res = await fetch(withBase('/api/fittowork/antrean/import'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal mengimpor antrean.');
  return data; // { success, queued, skipped, errors, warnings, message }
}

export async function deleteAntrean(id) {
  const res = await apiFetch(`/api/fittowork/antrean/${id}`, { method: 'DELETE' });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal mengeluarkan pekerja dari antrean.');
  return data;
}

export async function createAntrean(payload) {
  const res = await apiFetch('/api/fittowork/antrean', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal menambahkan pekerja ke antrean.');
  return data;
}

export async function resetAntrean(tanggal) {
  const qs = tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : '';
  const res = await apiFetch(`/api/fittowork/antrean/reset${qs}`, {
    method: 'DELETE',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || 'Gagal mereset antrean.');
  return data;
}

export async function listRekap(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  const res = await apiFetch(`/api/fittowork/rekap${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil data rekap.');
  return unwrapList(await res.json());
}

export async function getRekapSummary(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))
  ).toString();
  const res = await apiFetch(`/api/fittowork/rekap/summary${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil ringkasan rekap.');
  return res.json();
}

// Daftar tanggal (bucket harian) dari SELURUH dataset yang cocok filter,
// dipakai sidebar filter tanggal agar tidak terbatas pada halaman aktif.
export async function getRekapDates(params = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all'))
  ).toString();
  const res = await apiFetch(`/api/fittowork/rekap/dates${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Gagal mengambil daftar tanggal rekap.');
  return res.json(); // [{ tanggal: 'YYYY-MM-DD', total: number }]
}

export async function getRekapByPekerja(pekerjaId) {
  const res = await apiFetch(`/api/fittowork/rekap/${pekerjaId}`);
  if (!res.ok) throw new Error('Data rekap pekerja tidak ditemukan.');
  return res.json();
}

// Shared download helper for rekap exports. Strips page/size (export always
// fetches ALL filtered rows) and empty/'all' values, then triggers a browser
// download using the server-provided filename when available.
async function downloadRekapExport(path, params = {}, fallbackFilename, errorMessage) {
  const token = getToken();
  const qs = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(
        ([k, v]) => k !== 'page' && k !== 'size' && v != null && v !== '' && v !== 'all'
      )
    )
  ).toString();
  const res = await fetch(withBase(`${path}${qs ? `?${qs}` : ''}`), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error?.message || errorMessage);
  }
  const blob = await res.blob();

  // Pakai nama file dari server bila tersedia; fallback ke nama default.
  let filename = fallbackFilename;
  const cd = res.headers.get('Content-Disposition') || '';
  const star = cd.match(/filename\*=UTF-8''([^;]+)/i);
  const plain = cd.match(/filename="?([^";]+)"?/i);
  if (star && star[1]) {
    try { filename = decodeURIComponent(star[1]); } catch { /* pakai plain */ }
  } else if (plain && plain[1]) {
    filename = plain[1];
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportRekap(params = {}) {
  return downloadRekapExport(
    '/api/fittowork/rekap/export',
    params,
    'Rekap_Kondisi_Pekerja.xlsx',
    'Gagal mengunduh export Excel.'
  );
}

export async function exportRekapKartu(params = {}) {
  return downloadRekapExport(
    '/api/fittowork/rekap/export-kartu',
    params,
    'Kartu_Kesehatan_Pekerja.xlsx',
    'Gagal mengunduh export kartu.'
  );
}

