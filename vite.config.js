import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiPort = Number(process.env.API_PORT) || 3001;

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: Number(process.env.VITE_PORT) || 3000,
    open: false,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`
    }
  }
})
