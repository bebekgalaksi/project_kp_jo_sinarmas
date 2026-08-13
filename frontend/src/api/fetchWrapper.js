export const customFetch = async (url, options = {}) => {
    const token = localStorage.getItem('token');
    
    // Prefix URL with /api/inspeksi if it starts with /api/ (to route properly)
    let finalUrl = url;
    if (url.startsWith('/api/')) {
        finalUrl = url.replace('/api/', '/api/inspeksi/');
    }

    const headers = {
        ...(options.headers || {}),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`finalUrl`, {
        ...options,
        headers
    });

    if (response.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
    }

    return response;
};


