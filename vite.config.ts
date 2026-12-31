import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // The version shown in ? How to comes from package.json, so it is never typed twice.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Fixed dev port, distinct from sp4cetime (5173), so both run side by side;
  // strictPort fails loudly instead of drifting (the Grove's portal points here).
  server: { port: 5174, strictPort: true },
  // (The one typeface carried with the app is small enough to go inside the stylesheet, so
  // that the one-file build stays one file.)
  // (`--mode single`, for the one-file build: the pieces fetched on demand, the Paths panel
  // and the recorder, are put back inside the one script, since a file opened from a disk can fetch nothing.)
  build: { sourcemap: false, target: 'es2022', assetsInlineLimit: 40_000, ...(mode === 'single' ? { rollupOptions: { output: { inlineDynamicImports: true } } } : {}) },
  test: { environment: 'node', include: ['src/**/*.test.ts'], testTimeout: 20_000 },
}) as never);
