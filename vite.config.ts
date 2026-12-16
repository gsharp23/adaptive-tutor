import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The app talks to the small tutor backend through /api.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
