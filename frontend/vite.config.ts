import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** The `add_header Name "value"` lines of the nginx include, so `vite preview` serves what nginx serves (T2). */
function nginxSecurityHeaders(): Record<string, string> {
  const conf = readFileSync(new URL('./nginx/security-headers.conf', import.meta.url), 'utf8');
  const headers: Record<string, string> = {};
  for (const line of conf.split('\n')) {
    const match = /^add_header\s+([\w-]+)\s+"([^"]*)"/.exec(line.trim());
    if (match) {
      headers[match[1]] = match[2];
    }
  }
  return headers;
}

const securityHeaders = nginxSecurityHeaders();

/** Cross-origin isolation only: the dev server needs inline scripts, so it cannot use the CSP. */
const isolationHeaders = Object.fromEntries(
  Object.entries(securityHeaders).filter(([name]) => name.startsWith('Cross-Origin-')),
);

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': 'http://localhost:8080' }, headers: isolationHeaders },
  preview: { headers: securityHeaders },
  worker: { format: 'es' },
  // Pre-bundled when the dev server starts, so the first use of the voice does not reload the page.
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // Code that only runs in ONNX Runtime or as a worker entry (sonar-project.properties).
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/main.tsx',
        'src/test/**',
        'src/core/audio/adapters/supertonic/supertonicRuntime.ts',
        'src/**/*.worker.ts',
      ],
    },
  },
});
