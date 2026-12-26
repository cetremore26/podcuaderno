// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Piper, davefx and espeak-ng (GPL-3.0-or-later) stay out of the build until the project has the
 * ADR of its licence (ADR-0021 §2, risk R-14 of docs/04).
 */
const GPL_PACKAGE = '@diffusionstudio/piper-wasm';
const GPL_FILE = /piper_phonemize|espeak/i;

function filesUnder(folder: URL): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, encoding: 'utf8' });
}

describe('no GPL code in the build (R-14)', () => {
  it('does not depend on piper-wasm', () => {
    const pkg = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
    const lock = readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8');
    expect(pkg).not.toContain(GPL_PACKAGE);
    expect(lock).not.toContain(GPL_PACKAGE);
  });

  it('ships no espeak-ng or piper-phonemize file in dist/ or public/', () => {
    const shipped = [
      ...filesUnder(new URL('../../dist/', import.meta.url)),
      ...filesUnder(new URL('../../public/', import.meta.url)),
    ];
    expect(shipped.filter((file) => GPL_FILE.test(file))).toEqual([]);
  });
});
