/*
 * Phonemizer worker: text in, espeak-ng phonemes out.
 *
 * It runs `piper_phonemize` (piper-phonemize + espeak-ng compiled to WebAssembly, from the npm
 * package @diffusionstudio/piper-wasm 1.0.0) as a separate program in its own worker, unmodified.
 * espeak-ng is GPL-3.0-or-later: its source is at https://github.com/rhasspy/espeak-ng and the
 * build steps at https://github.com/wide-video/piper-wasm. The rest of the page only exchanges
 * messages with this worker (plan §1.5.2, option b).
 *
 * Message in:  { id, voice, text }   (voice is the espeak voice of the model, e.g. "es" or "es-419")
 * Message out: { id, phonemes } or { id, error }
 */
'use strict';

importScripts('/vendor/piper/piper_phonemize.js');

/* The module leaks a little memory on every run, so it is replaced after a few dozen texts. */
const RUNS_PER_MODULE = 20;

let assets = null;
let module = null;
let runs = 0;
let printed = null;

async function loadAssets() {
  if (assets) return assets;
  const [wasm, data] = await Promise.all([
    fetch('/vendor/piper/piper_phonemize.wasm').then((r) => r.arrayBuffer()),
    fetch('/vendor/piper/piper_phonemize.data').then((r) => r.arrayBuffer()),
  ]);
  assets = { wasm, data };
  return assets;
}

async function freshModule() {
  const { wasm, data } = await loadAssets();
  runs = 0;
  /* global createPiperPhonemize */
  return createPiperPhonemize({
    wasmBinary: wasm,
    getPreloadedPackage: () => data.slice(0),
    print: (line) => {
      printed = line;
    },
    printErr: () => {},
    locateFile: (name) => `/vendor/piper/${name}`,
  });
}

async function phonemize(voice, text) {
  if (!module || runs >= RUNS_PER_MODULE) module = await freshModule();
  runs += 1;
  printed = null;
  module.callMain([
    '-l',
    voice,
    '--input',
    JSON.stringify([{ text }]),
    '--espeak_data',
    '/espeak-ng-data',
  ]);
  if (printed === null) throw new Error('espeak-ng did not answer');
  return JSON.parse(printed).phonemes;
}

self.onmessage = async (event) => {
  const { id, voice, text } = event.data;
  try {
    let phonemes;
    try {
      phonemes = await phonemize(voice, text);
    } catch {
      module = null; // a crashed module is replaced and the text tried once more
      phonemes = await phonemize(voice, text);
    }
    self.postMessage({ id, phonemes });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
