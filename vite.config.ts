import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Optional, exact hostname for an authenticated development proxy.
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : []
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { allowedHosts, strictPort: true },
  preview: { allowedHosts, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
        },
      },
    },
  },
})
