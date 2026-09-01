# Frontend Authentication Issue - Analysis & Fix

## Problem Summary

Setelah login, user dapat mengakses database dan sistem bekerja dengan baik. Namun, **setiap kali user menggunakan fitur-fitur di modul, aplikasi selalu kembali ke halaman login**.

**Root Cause:** Frontend tidak memiliki **Response Interceptor** untuk menangani 401 Unauthorized errors dari backend. Ketika token JWT expired atau tidak valid, backend mengembalikan 401, tetapi frontend tidak memiliki handler untuk situasi ini.

---

## Technical Analysis

### Backend Authentication Flow (✓ WORKING)

```
User Login
    ↓
POST /api/auth/login (credentials)
    ↓
Backend validates credentials
    ↓
Backend creates JWT token (expires in 480 minutes)
    ↓
Returns: { access_token, token_type, user }
    ↓
Frontend stores token in localStorage/sessionStorage
```

**✓ Backend correctly:**
- Creates JWT tokens with 480-minute expiration
- Validates tokens using HS256 algorithm
- Returns 401 Unauthorized with proper error messages when:
  - Token is expired: "Token autentikasi telah kedaluwarsa."
  - Token is invalid: "Token autentikasi tidak valid."
  - Authorization header missing: "Header Authorization dengan Bearer Token diperlukan."

### Frontend Authentication Flow (❌ BROKEN)

```
App loads
    ↓
Token loaded from localStorage
    ↓
Request Interceptor adds: Authorization: Bearer {token}
    ↓
API Call: GET /api/fittowork/pekerja
    ↓
Backend receives request
    ↓
Backend validates token
    ↓
Token is VALID → 200 OK ✓
Token is INVALID/EXPIRED → 401 Unauthorized ❌
    ↓
❌ NO RESPONSE INTERCEPTOR ❌
    ↓
Raw error shown to user instead of redirecting to login
```

**❌ Frontend problems:**
1. **No Response Interceptor** - Axios is configured with only request interceptor, no response interceptor
2. **No 401 Error Handler** - When token expires mid-session, no automatic logout or redirect
3. **No Token Refresh** - Sessions die after 480 minutes (8 hours), forcing re-login
4. **Dual Storage Confusion** - Uses both localStorage and sessionStorage inconsistently
5. **Only checks token on app load** - Not during active API usage

---

## Solution

### Option 1: Temporary Quick Fix (Use Immediately)

Use the updated index.html file:

```bash
# Replace the current index.html with the fixed version
cp c:\apps\frontend\index.html c:\apps\frontend\index.html.backup
cp c:\apps\frontend\index-fixed.html c:\apps\frontend\index.html
```

This adds:
- Fetch interceptor that checks for 401 responses
- Auto-logout on 401
- Auto-redirect to login page
- Token validation utility function
- Logout utility function

### Option 2: Proper Fix (Update Frontend Build)

Add this to your frontend project's axios configuration file:

**File:** `src/api/axios.js` or `src/api/client.js` (or wherever axios is configured)

```javascript
import axios from 'axios';

const axiosInstance = axios.create({
    baseURL: process.env.REACT_APP_API_URL || '/api',
    timeout: 30000,
});

// REQUEST INTERCEPTOR - Add Authorization header
axiosInstance.interceptors.request.use(
    config => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    error => Promise.reject(error)
);

// RESPONSE INTERCEPTOR - Handle 401 errors (NEW - ADD THIS!)
axiosInstance.interceptors.response.use(
    response => response,
    error => {
        if (error.response && error.response.status === 401) {
            console.warn('Authentication failed:', error.response.data?.error?.message);
            
            // Clear all stored credentials
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('user');
            sessionStorage.removeItem('userName');
            sessionStorage.removeItem('userRole');
            sessionStorage.removeItem('role');
            
            // Clear axios auth header
            delete axiosInstance.defaults.headers.common['Authorization'];
            
            // Redirect to login
            window.location.href = '/';
            
            return Promise.reject(new Error('Token expired. Redirecting to login...'));
        }
        
        return Promise.reject(error);
    }
);

export default axiosInstance;
```

### Option 3: Advanced Fix (With Token Refresh)

For a more robust solution, implement token refresh:

```javascript
// Backend: Add token refresh endpoint
POST /api/auth/refresh
Input: { refresh_token }
Output: { access_token, expires_in }

// Frontend: Implement refresh interceptor
axiosInstance.interceptors.response.use(
    response => response,
    async error => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;
            
            try {
                // Try to refresh token
                const refreshToken = localStorage.getItem('refresh_token');
                const response = await axios.post('/api/auth/refresh', { 
                    refresh_token: refreshToken 
                });
                
                // Store new token
                const { access_token } = response.data;
                localStorage.setItem('token', access_token);
                
                // Retry original request with new token
                originalRequest.headers.Authorization = `Bearer ${access_token}`;
                return axiosInstance(originalRequest);
            } catch (refreshError) {
                // Refresh failed, logout user
                handleLogout();
                window.location.href = '/';
                return Promise.reject(refreshError);
            }
        }
        
        return Promise.reject(error);
    }
);
```

---

## Implementation Steps

### Step 1: Immediate Workaround (Temporary)
```bash
# Use the fixed index.html
cd c:\apps\frontend
# The index-fixed.html is ready to use
```

### Step 2: Identify Frontend Build Process
```bash
# Check if there's a build script
cd c:\apps\frontend
ls -la  # Look for package.json, vite.config.js, etc.
npm run build  # or yarn build, or pnpm build
```

### Step 3: Update Frontend Code
Locate your axios setup file and add the response interceptor code (Option 2 above).

### Step 4: Rebuild and Test
```bash
npm run build  # or your build command
# Test the application
# - Login
# - Navigate to different modules
# - Should NOT redirect to login randomly
```

### Step 5: Monitor and Log
Add logging to track 401 errors:
```javascript
// In response interceptor
if (error.response?.status === 401) {
    console.error('401 Error Details:', {
        url: error.response.config.url,
        message: error.response.data?.error?.message,
        timestamp: new Date().toISOString()
    });
    // Then proceed with logout...
}
```

---

## Testing

### Test 1: Verify Login Works
```
1. Navigate to http://localhost:3000
2. Login with credentials
3. Check that access_token is in localStorage
4. Should see dashboard
```

### Test 2: Verify API Calls Include Token
```
1. Open browser DevTools → Network tab
2. Click on any API call
3. Check Headers → Authorization
4. Should see: Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...
```

### Test 3: Verify 401 Handling
```
1. Login successfully
2. Open browser DevTools Console
3. Run: localStorage.removeItem('token')
4. Navigate to any module page
5. Should see: "Session expired. Please login again."
6. Should redirect to login page (not stuck on current page)
```

### Test 4: Verify Long Session (Optional)
```
1. Login
2. Keep browser open for 8+ hours
3. Try to use any module feature
4. Should redirect to login (token expired)
5. Not get stuck or show raw error
```

---

## Files Provided

1. **AUTH_FIX_INSTRUCTIONS.js** - Complete response interceptor code with documentation
2. **index-fixed.html** - Temporary fixed version that includes fetch interceptor
3. **test_auth.php** - Backend test to verify JWT token handling

---

## Checklist: What Needs to Happen

- [ ] Add response interceptor to frontend axios configuration
- [ ] Clear localStorage/sessionStorage on 401
- [ ] Redirect to login on 401
- [ ] Test with expired token
- [ ] Test with invalid token
- [ ] Test with missing authorization header
- [ ] Verify module features work without redirecting to login
- [ ] Monitor logs for any 401 errors in production

---

## Expected Behavior After Fix

### Before Fix (❌ Current)
1. User logs in → Can see dashboard ✓
2. User clicks on a module feature (e.g., "Data Pekerja")
3. API call is made with valid token
4. If token is valid → Works fine ✓
5. If token expired/invalid → **Raw error shown, user stuck on page** ❌

### After Fix (✓ Expected)
1. User logs in → Can see dashboard ✓
2. User clicks on a module feature
3. API call is made with token
4. If token is valid → Works fine ✓
5. If token expired/invalid → **Auto-logout, redirect to login page** ✓

---

## Backend Notes

The backend is correctly configured:
- ✓ Validates JWT tokens
- ✓ Returns 401 for invalid/expired tokens
- ✓ CORS headers are set correctly
- ✓ Database connection works
- ✓ Authentication middleware works

**No backend changes are needed** - the issue is purely frontend.

---

## Questions?

For more details on JWT implementation, see:
- Backend: `src/Core/Auth.php`
- Backend: `src/Core/Middleware.php`
- Backend: `src/Modules/Shared/AuthController.php`

For testing backend auth manually:
```bash
php C:\apps\backend\test_auth.php
```
