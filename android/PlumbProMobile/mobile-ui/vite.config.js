import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  base: './',
  plugins: [react()],
  define: {
    __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
    __API_URL__: JSON.stringify(process.env.MOBILE_API_URL || ''),
    // push is compiled in only when android/app/google-services.json exists (see scripts/build-web.mjs)
    __PUSH__: JSON.stringify(process.env.MOBILE_PUSH === '1'),
  },
  build: { outDir: resolve(here, '../www'), emptyOutDir: true, sourcemap: false, target: 'es2019', chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5180 },
});
