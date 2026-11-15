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
  build: {
    outDir: process.env.BUILD_OUT || 'dist',
    rollupOptions: {
      output: {
        // Split the big stable vendors out of the app chunk: they hash rarely,
        // so live-update bundles (and browser cache) stay small per release.
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  define: {
    __STAIE_VERSION__: JSON.stringify(pkg.version),
  },
})
