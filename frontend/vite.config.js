import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Served under a subpath on the Apache deployment (http://host/ehfs/fittowork/).
  // This makes all asset URLs and import.meta.env.BASE_URL resolve to /ehfs/fittowork/.
  base: '/ehfs/fittowork/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      }
    }
  }
})
