import React, { useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export const ProtectedRoute = ({ requiredModule }) => {
    const { user, loading } = useContext(AuthContext);
    const location = useLocation();

    if (loading) {
        return <div>Loading...</div>;
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (requiredModule && !user.modules.includes(requiredModule) && !user.roles.includes('superadmin')) {
        // Fallback redirection based on their allowed modules
        if (user.modules.includes('fittowork')) {
            return <Navigate to="/fittowork" replace />;
        } else if (user.modules.includes('inspeksi')) {
            return <Navigate to="/inspeksi" replace />;
        }
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
};
