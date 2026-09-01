/**
 * FRONTEND AUTHENTICATION FIX
 * 
 * Add this code to your frontend project's main axios setup file
 * (usually in your React/Vue/Angular app initialization)
 * 
 * This adds a Response Interceptor to handle 401 Unauthorized errors
 * and automatically redirect to login page when token expires or is invalid.
 */

// ============================================================================
// RESPONSE INTERCEPTOR - ADD THIS TO YOUR AXIOS CONFIGURATION
// ============================================================================

/**
 * Handle 401 Unauthorized responses (token expired, invalid, or missing)
 */
axiosInstance.interceptors.response.use(
    // Success: Return response as-is
    (response) => response,
    
    // Error: Handle 401 and other errors
    (error) => {
        // Check if error is 401 Unauthorized
        if (error.response && error.response.status === 401) {
            console.warn('Authentication failed (401):', error.response.data?.error?.message);
            
            // Clear all stored credentials
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('user');
            sessionStorage.removeItem('userName');
            sessionStorage.removeItem('userRole');
            sessionStorage.removeItem('role');
            
            // Clear axios auth header for future requests
            delete axiosInstance.defaults.headers.common['Authorization'];
            
            // Redirect to login page
            // If using React Router: navigate('/login');
            // If using vanilla JS: window.location.href = '/login';
            // If using Vue Router: router.push('/login');
            
            window.location.href = '/';  // Redirect to home/login
            
            // Return rejected promise to stop further processing
            return Promise.reject(new Error('Token expired or invalid. Redirecting to login...'));
        }
        
        // For other errors, return as-is
        return Promise.reject(error);
    }
);

// ============================================================================
// IMPLEMENTATION INSTRUCTIONS
// ============================================================================

/**
 * WHERE TO ADD THIS CODE:
 * 
 * 1. If using Vite + React:
 *    - Add to src/main.jsx or src/api/axios.js
 *    - Make sure it's called AFTER axios instance is created
 *    
 * 2. If using Create React App:
 *    - Add to src/index.js or src/api/client.js
 *    - Import and initialize early in the app
 *    
 * 3. If using Vue:
 *    - Add to src/main.js or src/plugins/axios.js
 *    - Initialize before creating the Vue app
 *    
 * 4. If using Angular:
 *    - Add to HttpInterceptor service
 *    - Register in app.config.ts or app.module.ts
 *
 * EXAMPLE - Complete axios setup file:
 * 
 * import axios from 'axios';
 * 
 * const axiosInstance = axios.create({
 *     baseURL: process.env.REACT_APP_API_URL || '/api',
 *     timeout: 30000,
 * });
 * 
 * // REQUEST INTERCEPTOR - Add Authorization header
 * axiosInstance.interceptors.request.use(
 *     config => {
 *         const token = localStorage.getItem('token');
 *         if (token) {
 *             config.headers.Authorization = `Bearer ${token}`;
 *         }
 *         return config;
 *     },
 *     error => Promise.reject(error)
 * );
 * 
 * // RESPONSE INTERCEPTOR - Handle errors (from above)
 * axiosInstance.interceptors.response.use(
 *     response => response,
 *     error => {
 *         if (error.response && error.response.status === 401) {
 *             // Clear storage and redirect...
 *         }
 *         return Promise.reject(error);
 *     }
 * );
 * 
 * export default axiosInstance;
 */

// ============================================================================
// OPTIONAL: TOKEN EXPIRATION CHECKER
// ============================================================================

/**
 * Optional: Check token validity before making API calls
 * This prevents making requests with already-expired tokens
 */
function isTokenValid() {
    const token = localStorage.getItem('token');
    if (!token) return false;
    
    try {
        // Decode JWT manually (third part is payload)
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        
        const payload = JSON.parse(atob(parts[1]));
        const expiresAt = payload.exp * 1000; // Convert to milliseconds
        
        // Token is valid if expiration is more than 1 minute away
        return expiresAt > (Date.now() + 60000);
    } catch (e) {
        console.error('Error checking token validity:', e);
        return false;
    }
}

/**
 * Usage:
 * 
 * if (!isTokenValid()) {
 *     // Token expired, clear storage and redirect to login
 *     localStorage.removeItem('token');
 *     window.location.href = '/';
 * }
 * 
 * // Then make API call...
 * const response = await axiosInstance.get('/api/auth/me');
 */

// ============================================================================
// OPTIONAL: LOGOUT UTILITY FUNCTION
// ============================================================================

function logout() {
    // Clear all stored data
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userRole');
    sessionStorage.removeItem('role');
    
    // Clear axios header
    delete axiosInstance.defaults.headers.common['Authorization'];
    
    // Redirect to login
    window.location.href = '/';
}

/**
 * Usage: logout() after user clicks logout button
 */
