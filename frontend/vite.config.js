import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Served under a subpath on the deployment (http://host/ehfs/).
  // This makes all asset URLs and import.meta.env.BASE_URL resolve to /ehfs/.
  base: '/ehfs/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/ehfs/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ehfs/, ''),
      },
      '/ehfs/fittowork/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ehfs\/fittowork/, ''),
      },
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      }
    }
  }
})
