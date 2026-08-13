import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forward semua request /api ke FastAPI backend
      '/api': {
        target: 'http://0.0.0.0:8000',
        changeOrigin: true,
      },
      // Forward request /static untuk bukti foto dari FastAPI
      '/static': {
        target: 'http://0.0.0.0:8000',
        changeOrigin: true,
      },
      // Forward request /uploads untuk path bukti foto lama
      '/uploads': {
        target: 'http://0.0.0.0:8000',
        changeOrigin: true,
      },
    },
  },
})
