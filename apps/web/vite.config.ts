import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    hmr: {
      // Don't crash the page on HMR failures
      overlay: true,
    },
    watch: {
      // Ignore dist folder changes to prevent reload loops
      ignored: ['**/dist/**'],
    },
  },
  build: {
    outDir: 'dist',
  },
  optimizeDeps: {
    exclude: ['novel'],
  },
})
