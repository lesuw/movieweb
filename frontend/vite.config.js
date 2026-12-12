import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const api = process.env.CINEMOOD_API || 'http://127.0.0.1:5174'
const proxy = { '/api': api }

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy,
  },
})
