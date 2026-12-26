// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ORT_VERSION,
  ORT_WASM_FILE,
  ORT_WASM_PATH,
} from '../../src/core/audio/adapters/supertonic/vendor';

describe('WebAssembly runtime of ONNX Runtime Web', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>;
    scripts: Record<string, string>;
  };

  it('is loaded from the folder of the exact version in package.json', () => {
    expect(pkg.dependencies['onnxruntime-web']).toBe(ORT_VERSION);
    expect(ORT_WASM_PATH).toBe(`/vendor/onnxruntime-web-${ORT_VERSION}/`);
    expect(ORT_WASM_FILE).toBe(`${ORT_WASM_PATH}ort-wasm-simd-threaded.wasm`);
  });

  it('is copied before every build and dev server', () => {
    expect(pkg.scripts.build).toContain('node scripts/copy-vendor.mjs');
    expect(pkg.scripts.dev).toContain('node scripts/copy-vendor.mjs');
  });
});
