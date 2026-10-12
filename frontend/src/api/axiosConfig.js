import axios from 'axios';

// Resolve the API base from Vite's BASE_URL so the app works both at the
// domain root and under a subpath such as /ehfs/.
// BASE_URL is '/ehfs/' -> baseURL becomes '/ehfs/api'.
const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`;

const api = axios.create({
    baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('user');
            const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');
            if (!window.location.pathname.endsWith('/login')) {
                window.location.href = `${appBase}/login`;
            }
        }
        return Promise.reject(error);
    }
);

export default api;
