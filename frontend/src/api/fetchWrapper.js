// Resolve the API base from Vite's BASE_URL so the app works both at the
// domain root and under a subpath such as /ehfs/fittowork/.
const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, ''); // '' or '/ehfs/fittowork'
const API_BASE = `${APP_BASE}/api`;

export const customFetch = async (url, options = {}) => {
    const token = localStorage.getItem('token');

    // Normalise: caller passes '/api/...'; turn it into '<APP_BASE>/api/...'
    let finalUrl = url.startsWith('/api')
        ? `${APP_BASE}${url}`
        : url;

    // Smart route mapping for Inspeksi module legacy paths
    if (finalUrl === `${API_BASE}/lokasi` || finalUrl.startsWith(`${API_BASE}/lokasi/`)) {
        finalUrl = finalUrl.replace(`${API_BASE}/lokasi`, `${API_BASE}/inspeksi/lokasi`);
    } else if (finalUrl === API_BASE + '/inspeksi' || finalUrl.startsWith(`${API_BASE}/inspeksi/`)) {
        if (finalUrl === `${API_BASE}/inspeksi`) {
            finalUrl = `${API_BASE}/inspeksi/inspeksi`;
        } else if (
            !finalUrl.startsWith(`${API_BASE}/inspeksi/inspeksi`) &&
            !finalUrl.startsWith(`${API_BASE}/inspeksi/lokasi`) &&
            !finalUrl.startsWith(`${API_BASE}/inspeksi/maintenance`) &&
            !finalUrl.startsWith(`${API_BASE}/inspeksi/add_inspeksi_temuan`)
        ) {
            finalUrl = finalUrl.replace(`${API_BASE}/inspeksi/`, `${API_BASE}/inspeksi/inspeksi/`);
        }
    } else if (finalUrl === `${API_BASE}/maintenance` || finalUrl.startsWith(`${API_BASE}/maintenance/`)) {
        finalUrl = finalUrl.replace(`${API_BASE}/maintenance`, `${API_BASE}/inspeksi/maintenance`);
    } else if (finalUrl === `${API_BASE}/add_inspeksi_temuan` || finalUrl.startsWith(`${API_BASE}/add_inspeksi_temuan/`)) {
        finalUrl = finalUrl.replace(`${API_BASE}/add_inspeksi_temuan`, `${API_BASE}/inspeksi/add_inspeksi_temuan`);
    }

    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Do NOT set Content-Type header when sending FormData (allows browser to set boundary)
    if (options.body instanceof FormData) {
        delete headers['Content-Type'];
    }

    const response = await fetch(finalUrl, {
        ...options,
        headers
    });

    if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        window.location.href = `${APP_BASE}/login`;
    }

    return response;
};
