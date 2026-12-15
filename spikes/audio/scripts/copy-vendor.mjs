// Copies the third-party runtime files (WASM, data and the classic scripts that load them) from
// node_modules to public/vendor, which is ignored by git. They are served by the site itself and
// never committed (no binaries in the repository).
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'public', 'vendor');

/** [source inside node_modules, destination inside public/vendor] */
const files = [];

rmSync(target, { recursive: true, force: true });
for (const [from, to] of files) {
  const destination = join(target, to);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(join(root, 'node_modules', from), destination);
}
console.log(`vendor: ${files.length} files copied to public/vendor`);
