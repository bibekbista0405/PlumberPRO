import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(here, '../package.json'), 'utf8'));
// The native versionCode this web bundle is built against. An over-the-air bundle may only be applied on an APK whose code is >= this.
const gradle = resolve(here, '../android/app/build.gradle');
const nativeCode = existsSync(gradle) ? Number((readFileSync(gradle, 'utf8').match(/versionCode\s+(\d+)/) || [])[1]) || 0 : 0;
const buildIso = process.env.MOBILE_BUILD_ISO || new Date().toISOString();

export default defineConfig({
  root: here,
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUNDLE_VERSION__: JSON.stringify(process.env.MOBILE_BUNDLE_VERSION || pkg.version),
    __BUILD_ISO__: JSON.stringify(buildIso),
    __NATIVE_CODE__: JSON.stringify(nativeCode),
    __OTA_URL__: JSON.stringify(process.env.MOBILE_OTA_URL || ''),
    __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
    __API_URL__: JSON.stringify(process.env.MOBILE_API_URL || ''),
    // push is compiled in only when android/app/google-services.json exists (see scripts/build-web.mjs)
    __PUSH__: JSON.stringify(process.env.MOBILE_PUSH === '1'),
  },
  build: { outDir: resolve(here, '../www'), emptyOutDir: true, sourcemap: false, target: 'es2019', chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5180 },
});
