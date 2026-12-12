import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

export default defineConfig({
  plugins: [react()],
  // The version shown in ? How to comes from package.json, so it is never typed twice.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Fixed dev port, distinct from sp4cetime (5173), so both run side by side;
  // strictPort fails loudly instead of drifting (the Grove's portal points here).
  server: { port: 5174, strictPort: true },
  build: { sourcemap: false, target: 'es2022' },
  test: { environment: 'node', include: ['src/**/*.test.ts'], testTimeout: 20_000 },
} as never);
