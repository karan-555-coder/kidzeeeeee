import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // iOS 15 devices and older Android WebViews are supported, so newer syntax must be compiled down.
    target: ['es2020', 'chrome87', 'safari14'],
    // Phaser alone is 1.2 MB, and it is needed before anything can be drawn.
    chunkSizeWarningLimit: 1300,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Kept apart from the game code, so an update does not make players download the engine again.
          groups: [{ name: 'phaser', test: /node_modules[\\/]phaser[\\/]/ }],
        },
      },
    },
  },
  server: {
    port: 3000,
    open: true,
  },
})