/** Version of onnxruntime-web, pinned in package.json; its WebAssembly files live under it. */
export const ORT_VERSION = '1.31.1';

/** Where scripts/copy-vendor.mjs leaves the WebAssembly runtime, served by the site itself. */
export const ORT_WASM_PATH = `/vendor/onnxruntime-web-${ORT_VERSION}/`;
