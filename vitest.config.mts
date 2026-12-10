import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Unit tests for pure logic only (no React Native). Screens are checked in the browser preview.
export default defineConfig({
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./proxy/src/risk', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
