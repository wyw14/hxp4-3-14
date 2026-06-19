import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 5186,
    proxy: {
      '/api': {
        target: 'http://localhost:3016',
        changeOrigin: true
      }
    }
  }
})
