import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: { input: ['index.html', '404.html', 'web/index.html', 'utkarsh/index.html', 'privacy/index.html', 'terms/index.html'].map(page => resolve(import.meta.dirname, page)) }
  },
  server: { host: '127.0.0.1' }
})
