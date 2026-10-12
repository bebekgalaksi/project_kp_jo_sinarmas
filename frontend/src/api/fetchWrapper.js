// Resolve the API base from Vite's BASE_URL so the app works both at the
// domain root and under a subpath such as /ehfs/.
const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export const customFetch = async (url, options = {}) => {
    const token = localStorage.getItem('token');

    // Normalise: caller passes '/api/...'; turn it into '<APP_BASE>/api/...'
    const finalUrl = url.startsWith('/api')
        ? `${APP_BASE}${url}`
        : url;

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
        if (!window.location.pathname.endsWith('/login')) {
            window.location.href = `${APP_BASE}/login`;
        }
    }

    return response;
};
