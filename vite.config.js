import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  // Web deploys live under /app/ on the marketing site (site/ is the hosting
  // root); Electron/Capacitor builds keep the default relative base in dist/.
  base: process.env.BUILD_BASE || './',
  build: { outDir: process.env.BUILD_OUT || 'dist' },
  define: {
    __STAIE_VERSION__: JSON.stringify(pkg.version),
  },
})
