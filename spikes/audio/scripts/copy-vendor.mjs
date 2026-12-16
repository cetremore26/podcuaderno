// Copies the third-party runtime files (WASM, data and the classic scripts that load them) from
// node_modules to public/vendor, which is ignored by git. They are served by the site itself and
// never committed (no binaries in the repository).
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'public', 'vendor');

/** [source inside node_modules, destination inside public/vendor] */
const files = [
  // ONNX Runtime Web, plain WebAssembly build (no JSEP, no WebGPU): see plan §1.1.
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'ort/ort-wasm-simd-threaded.mjs'],
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'ort/ort-wasm-simd-threaded.wasm'],
  // piper-phonemize + espeak-ng (GPL-3.0-or-later), used unmodified by public/espeak/phonemizer.worker.js.
  ['@diffusionstudio/piper-wasm/build/piper_phonemize.js', 'piper/piper_phonemize.js'],
  ['@diffusionstudio/piper-wasm/build/piper_phonemize.wasm', 'piper/piper_phonemize.wasm'],
  ['@diffusionstudio/piper-wasm/build/piper_phonemize.data', 'piper/piper_phonemize.data'],
  // FFmpeg's AAC encoder in WebAssembly (LGPL-2.1+), served as its own worker file (no blob: URL).
  [
    '@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.worker.js',
    'mediabunny/mediabunny-aac-encoder.worker.js',
  ],
  // LAME's MP3 encoder in WebAssembly (LGPL-2.0-or-later), also as its own worker file.
  [
    '@mediabunny/mp3-encoder/dist/bundles/mediabunny-mp3-encoder.worker.js',
    'mediabunny/mediabunny-mp3-encoder.worker.js',
  ],
];

rmSync(target, { recursive: true, force: true });
for (const [from, to] of files) {
  const destination = join(target, to);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(join(root, 'node_modules', from), destination);
}
console.log(`vendor: ${files.length} files copied to public/vendor`);
