import React, { createContext, useState, useEffect } from 'react';
import api from '../api/axiosConfig';
import { jwtDecode } from 'jwt-decode';

export const AuthContext = createContext();

const syncSession = (token, userData) => {
    if (token && userData) {
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userData));
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('user', JSON.stringify(userData));
        sessionStorage.setItem('userName', userData.nama_lengkap || '');
        const role = userData.roles?.includes('superadmin') ? 'master' : (userData.roles?.[0] || '');
        sessionStorage.setItem('userRole', role);
        sessionStorage.setItem('role', role);
    } else {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('userName');
        sessionStorage.removeItem('userRole');
        sessionStorage.removeItem('role');
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');
        
        if (token && storedUser) {
            try {
                const decoded = jwtDecode(token);
                if (decoded.exp * 1000 > Date.now()) {
                    const parsedUser = JSON.parse(storedUser);
                    setUser(parsedUser);
                    syncSession(token, parsedUser);
                } else {
                    syncSession(null, null);
                }
            } catch (err) {
                console.error("Invalid token", err);
                syncSession(null, null);
            }
        }
        setLoading(false);
    }, []);

    const login = async (nama_lengkap, password) => {
        try {
            const response = await api.post('/auth/login', { nama_lengkap, password });
            const token = response.data.access_token;
            const userData = response.data.user;
            
            syncSession(token, userData);
            setUser(userData);
            return userData;
        } catch (error) {
            throw error;
        }
    };

    const logout = () => {
        syncSession(null, null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};
