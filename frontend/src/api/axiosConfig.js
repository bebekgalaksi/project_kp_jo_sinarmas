import axios from 'axios';

// Resolve the API base from Vite's BASE_URL so the app works both at the
// domain root and under a subpath such as /ehfs/fittowork/.
// BASE_URL is '/ehfs/fittowork/' -> baseURL becomes '/ehfs/fittowork/api'.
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

export default api;
