import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // ── Fit to Work API (port 9210) ────────────────────────
      '/auth': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      '/pekerja': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      '/kesehatan': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      '/rekap': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      '/lookup': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },

      // ── API lama (port 9210 juga, preserve prefix /api) ────
      '/api': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      // Forward request /static untuk bukti foto dari FastAPI
      '/static': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
      // Forward request /uploads untuk path bukti foto lama
      '/uploads': {
        target: 'http://localhost:9210',
        changeOrigin: true,
      },
    },
  },
})
