export const customFetch = async (url, options = {}) => {
    const token = localStorage.getItem('token');

    let finalUrl = url;

    // Smart route mapping for Inspeksi module legacy paths
    if (url === '/api/lokasi' || url.startsWith('/api/lokasi/')) {
        finalUrl = url.replace('/api/lokasi', '/api/inspeksi/lokasi');
    } else if (url === '/api/inspeksi' || url.startsWith('/api/inspeksi/')) {
        if (url === '/api/inspeksi') {
            finalUrl = '/api/inspeksi/inspeksi';
        } else if (
            !url.startsWith('/api/inspeksi/inspeksi') && 
            !url.startsWith('/api/inspeksi/lokasi') && 
            !url.startsWith('/api/inspeksi/maintenance') &&
            !url.startsWith('/api/inspeksi/add_inspeksi_temuan')
        ) {
            finalUrl = url.replace('/api/inspeksi/', '/api/inspeksi/inspeksi/');
        }
    } else if (url === '/api/maintenance' || url.startsWith('/api/maintenance/')) {
        finalUrl = url.replace('/api/maintenance', '/api/inspeksi/maintenance');
    } else if (url === '/api/add_inspeksi_temuan' || url.startsWith('/api/add_inspeksi_temuan/')) {
        finalUrl = url.replace('/api/add_inspeksi_temuan', '/api/inspeksi/add_inspeksi_temuan');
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
        if (window.location.pathname !== '/login') {
            window.location.href = '/login';
        }
    }

    return response;
};
