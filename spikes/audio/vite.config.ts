import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Reads the `/*` block of public/_headers so that preview serves exactly what Cloudflare Pages serves. */
function pagesHeaders(): Record<string, string> {
  const lines = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n');
  const headers: Record<string, string> = {};
  for (const line of lines) {
    const match = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (match) headers[match[1]] = match[2].trim();
  }
  return headers;
}

const all = pagesHeaders();
/** The dev server needs inline scripts and a websocket for hot reload, so it gets isolation without the CSP. */
const isolation = {
  'Cross-Origin-Opener-Policy': all['Cross-Origin-Opener-Policy'],
  'Cross-Origin-Embedder-Policy': all['Cross-Origin-Embedder-Policy'],
  'Cross-Origin-Resource-Policy': all['Cross-Origin-Resource-Policy'],
};

export default defineConfig({
  server: { headers: isolation },
  preview: { headers: all },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 2048 },
});
