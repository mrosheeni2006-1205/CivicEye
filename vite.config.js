import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    open: false,
    proxy: {
      '/api/health': 'http://127.0.0.1:8000',
      '/api': 'http://localhost:3001'
    }
  }
})
