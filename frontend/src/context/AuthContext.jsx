import React, { createContext, useState, useEffect } from 'react';
import api from '../api/axiosConfig';
import { jwtDecode } from 'jwt-decode';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decoded = jwtDecode(token);
                // JWT structure from backend: { sub: nama_lengkap, user_id, modules, roles }
                setUser({
                    user_id: decoded.user_id,
                    nama_lengkap: decoded.sub,
                    modules: decoded.modules || [],
                    roles: decoded.roles || []
                });
            } catch (err) {
                console.error("Invalid token", err);
                localStorage.removeItem('token');
            }
        }
        setLoading(false);
    }, []);

    const login = async (nama_lengkap, password) => {
        try {
            const response = await api.post('/auth/login', { nama_lengkap, password });
            const token = response.data.access_token;
            localStorage.setItem('token', token);
            
            const decoded = jwtDecode(token);
            const userData = {
                user_id: decoded.user_id,
                nama_lengkap: decoded.sub,
                modules: decoded.modules || [],
                roles: decoded.roles || []
            };
            setUser(userData);
            return userData;
        } catch (error) {
            throw error;
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};
