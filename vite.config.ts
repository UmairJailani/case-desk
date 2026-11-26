import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from https://umairjailani.github.io/case-desk/
export default defineConfig({
  base: './',
  plugins: [react()],
})
