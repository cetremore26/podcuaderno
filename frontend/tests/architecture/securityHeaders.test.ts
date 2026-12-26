// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config';

/** Parsed on its own here, so a change in the parser of vite.config.ts cannot hide a difference. */
function nginxHeaders(): Map<string, string> {
  const conf = readFileSync(new URL('../../nginx/security-headers.conf', import.meta.url), 'utf8');
  const headers = new Map<string, string>();
  for (const line of conf.split(/\r?\n/)) {
    const words = line.trim().split(/\s+/);
    if (words[0] === 'add_header') {
      const quoted = line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
      headers.set(words[1], quoted);
    }
  }
  return headers;
}

describe('security headers (ADR-0021, T1 and T2)', () => {
  const nginx = nginxHeaders();

  it('nginx isolates the page, so ONNX Runtime can use threads', () => {
    expect(nginx.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(nginx.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(nginx.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
  });

  it('the CSP only allows this site and Hugging Face, WebAssembly and no inline styles', () => {
    const csp = nginx.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval';");
    expect(csp).toContain("connect-src 'self' https://huggingface.co https://*.hf.co;");
    expect(csp).toContain("style-src 'self';");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
  });

  it('vite preview serves exactly the headers of nginx', () => {
    expect(viteConfig.preview?.headers).toEqual(Object.fromEntries(nginx));
  });

  it('the dev server isolates the page without the CSP, which would block its inline scripts', () => {
    expect(viteConfig.server?.headers).toEqual({
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
  });

  it('every location of nginx that serves the SPA includes the headers', () => {
    const conf = readFileSync(new URL('../../nginx.conf', import.meta.url), 'utf8');
    const spaLocations = [...conf.matchAll(/location (\/assets\/|\/vendor\/|\/) \{([^}]*)\}/g)];
    expect(spaLocations.map(([, path]) => path)).toEqual(['/assets/', '/vendor/', '/']);
    for (const [, path, body] of spaLocations) {
      expect(body, `location ${path}`).toContain(
        'include /etc/nginx/snippets/security-headers.conf;',
      );
    }
  });
});
