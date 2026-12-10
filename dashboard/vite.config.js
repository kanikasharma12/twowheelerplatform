import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    allowedHosts: [
      'butler-whereas-benefit-inbox.trycloudflare.com'
    ]
  },
  preview: {
    port: 5174
  }
})
