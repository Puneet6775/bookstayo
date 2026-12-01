import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const target = process.env.VITE_SERVER_PROXY_URL || env.VITE_SERVER_PROXY_URL ||
    (env.VITE_API_BASE_URL?.startsWith('http') ? new URL(env.VITE_API_BASE_URL).origin : 'http://localhost:5000')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      fs: { allow: ['..'] },
      proxy: {
        '/api': { target, changeOrigin: true, secure: false },
        '/socket.io': { target, ws: true, changeOrigin: true, secure: false }
      }
    }
  }
})
