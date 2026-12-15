import { defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
// Read only the API location and proxy port. The API's NODE_ENV must not override the browser build.
const file = new URL('../.env', import.meta.url)
const env = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
export default defineConfig({
  plugins: [react(), tailwind()],
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(
      process.env.VITE_API_URL || env.VITE_API_URL || '/api',
    ),
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:' + (process.env.PORT || env.PORT || 4000) },
  },
  test: { environment: 'jsdom', setupFiles: './src/testSetup.js' },
})
