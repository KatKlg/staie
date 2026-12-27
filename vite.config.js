import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    // These URLs live on Firebase Hosting alongside /app/, outside native bundles.
    process.env.BUILD_BASE === '/app/' && {
      name: 'staie-home-screen',
      transformIndexHtml: () => [
        { tag: 'link', attrs: { rel: 'manifest', href: '/staie.webmanifest' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/assets/staie-192.png' } },
        { tag: 'link', attrs: { rel: 'icon', href: '/assets/staie-192.png' } },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'staie' } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#080910' } },
      ],
    },
  ],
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
})
