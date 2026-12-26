// Copies the WebAssembly runtime of ONNX Runtime Web from node_modules to public/vendor, which git
// ignores: the site serves it itself and no binary is committed (ADR-0018, ADR-0021). The folder
// carries the version, so nginx can cache it as immutable.
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(
  readFileSync(join(root, 'node_modules', 'onnxruntime-web', 'package.json'), 'utf8'),
);
const vendor = join(root, 'public', 'vendor');
const target = join(vendor, `onnxruntime-web-${version}`);

// The plain WebAssembly binary with threads and SIMD (no JSEP, no WebGPU). The JavaScript that
// loads it comes bundled with onnxruntime-web/wasm (src/core/audio/adapters/supertonic/vendor.ts).
const files = ['ort-wasm-simd-threaded.wasm'];

rmSync(vendor, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const file of files) {
  copyFileSync(join(root, 'node_modules', 'onnxruntime-web', 'dist', file), join(target, file));
}
console.log(`vendor: ${files.length} file(s) copied to public/vendor/onnxruntime-web-${version}`);
