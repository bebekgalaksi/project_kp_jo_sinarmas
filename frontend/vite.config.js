import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Served under a subpath on the Apache / Nginx deployment (http://host/ehfs/fittowork/).
  // This makes all asset URLs and import.meta.env.BASE_URL resolve to /ehfs/fittowork/.
  base: '/ehfs/fittowork/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/ehfs/fittowork/api': {
        target: process.env.BACKEND_URL || 'http://localhost:8080',
        changeOrigin: true,
      },
      '/api': {
        target: process.env.BACKEND_URL || 'http://localhost:8080',
        changeOrigin: true,
      },
      '/static': {
        target: process.env.BACKEND_URL || 'http://localhost:8080',
        changeOrigin: true,
      }
    }
  }
})
