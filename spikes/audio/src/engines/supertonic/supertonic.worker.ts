/*
 * Supertonic 2 inference worker. Adapted from web/helper.js of supertone-inc/supertonic
 * (commit 1e9799e), MIT License, Copyright (c) 2025 Supertone Inc. Changes: one worker, flat
 * typed arrays, models from the verified cache, and each chunk cut to its predicted length.
 */
import * as ort from 'onnxruntime-web/wasm';
import type { ModelFile } from '../../models/catalog';
import { loadModelFile } from '../../models/modelCache';
import { chunkText, preprocessText, textToIds } from './supertonicText';

export interface SupertonicFiles {
  readonly durationPredictor: ModelFile;
  readonly textEncoder: ModelFile;
  readonly vectorEstimator: ModelFile;
  readonly vocoder: ModelFile;
  readonly config: ModelFile;
  readonly indexer: ModelFile;
  readonly style: ModelFile;
}

export type SupertonicRequest =
  | { type: 'init'; files: SupertonicFiles; threads: number }
  | { type: 'synth'; id: number; text: string; speed: number; steps: number };

export type SupertonicResponse =
  | { type: 'ready'; id: 0; initSeconds: number; threads: number; sampleRate: number }
  | { type: 'audio'; id: number; samples: Float32Array; sampleRate: number }
  | { type: 'error'; id: number; message: string };

/** Pause between chunks of one text, as in the example. */
const CHUNK_SILENCE_SECONDS = 0.3;

interface Config {
  readonly ae: { readonly sample_rate: number; readonly base_chunk_size: number };
  readonly ttl: { readonly latent_dim: number; readonly chunk_compress_factor: number };
}

interface StyleJson {
  readonly style_ttl: { readonly dims: number[]; readonly data: unknown[] };
  readonly style_dp: { readonly dims: number[]; readonly data: unknown[] };
}

interface Loaded {
  readonly config: Config;
  readonly indexer: number[];
  readonly styleTtl: ort.Tensor;
  readonly styleDp: ort.Tensor;
  readonly durationPredictor: ort.InferenceSession;
  readonly textEncoder: ort.InferenceSession;
  readonly vectorEstimator: ort.InferenceSession;
  readonly vocoder: ort.InferenceSession;
}

let loaded: Loaded | null = null;

function reply(message: SupertonicResponse, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage(message, transfer);
}

async function json<T>(file: ModelFile): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await loadModelFile(file))) as T;
}

function styleTensor(style: StyleJson['style_ttl']): ort.Tensor {
  const data = Float32Array.from(style.data.flat(Infinity) as number[]);
  return new ort.Tensor('float32', data, style.dims);
}

async function session(file: ModelFile): Promise<ort.InferenceSession> {
  // One model at a time: the bytes can be collected before the next download is read.
  return ort.InferenceSession.create(new Uint8Array(await loadModelFile(file)), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
}

async function init(files: SupertonicFiles, threads: number) {
  const started = performance.now();
  ort.env.wasm.wasmPaths = '/vendor/ort/';
  ort.env.wasm.numThreads = threads;
  ort.env.wasm.proxy = false;
  const style = await json<StyleJson>(files.style);
  loaded = {
    config: await json<Config>(files.config),
    indexer: await json<number[]>(files.indexer),
    styleTtl: styleTensor(style.style_ttl),
    styleDp: styleTensor(style.style_dp),
    durationPredictor: await session(files.durationPredictor),
    textEncoder: await session(files.textEncoder),
    vectorEstimator: await session(files.vectorEstimator),
    vocoder: await session(files.vocoder),
  };
  reply({
    type: 'ready',
    id: 0,
    initSeconds: (performance.now() - started) / 1000,
    threads,
    sampleRate: loaded.config.ae.sample_rate,
  });
}

/** Standard normal noise (Box–Muller), as the example samples the initial latent. */
function gaussian(length: number): Float32Array {
  const out = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    const u1 = Math.max(0.0001, Math.random());
    const u2 = Math.random();
    out[index] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
  return out;
}

async function synthesizeChunk(model: Loaded, chunk: string, speed: number, steps: number) {
  const ids = textToIds(preprocessText(chunk, 'es'), model.indexer);
  const textIds = new ort.Tensor('int64', ids, [1, ids.length]);
  const textMask = new ort.Tensor('float32', new Float32Array(ids.length).fill(1), [
    1,
    1,
    ids.length,
  ]);
  const predicted = await model.durationPredictor.run({
    text_ids: textIds,
    style_dp: model.styleDp,
    text_mask: textMask,
  });
  const seconds = (predicted.duration.data as Float32Array)[0] / speed;
  const encoded = await model.textEncoder.run({
    text_ids: textIds,
    style_ttl: model.styleTtl,
    text_mask: textMask,
  });

  const rate = model.config.ae.sample_rate;
  const wavLength = Math.floor(seconds * rate);
  const chunkSize = model.config.ae.base_chunk_size * model.config.ttl.chunk_compress_factor;
  const latentLength = Math.max(1, Math.ceil(wavLength / chunkSize));
  const latentDim = model.config.ttl.latent_dim * model.config.ttl.chunk_compress_factor;
  let latent = gaussian(latentDim * latentLength);
  const latentMask = new ort.Tensor('float32', new Float32Array(latentLength).fill(1), [
    1,
    1,
    latentLength,
  ]);
  const totalStep = new ort.Tensor('float32', Float32Array.of(steps), [1]);
  for (let step = 0; step < steps; step++) {
    const denoised = await model.vectorEstimator.run({
      noisy_latent: new ort.Tensor('float32', latent, [1, latentDim, latentLength]),
      text_emb: encoded.text_emb,
      style_ttl: model.styleTtl,
      latent_mask: latentMask,
      text_mask: textMask,
      current_step: new ort.Tensor('float32', Float32Array.of(step), [1]),
      total_step: totalStep,
    });
    latent = new Float32Array(denoised.denoised_latent.data as Float32Array);
  }
  const vocoded = await model.vocoder.run({
    latent: new ort.Tensor('float32', latent, [1, latentDim, latentLength]),
  });
  const wav = vocoded.wav_tts.data as Float32Array;
  return wav.slice(0, Math.min(wav.length, wavLength));
}

async function synth(request: Extract<SupertonicRequest, { type: 'synth' }>) {
  const model = loaded;
  if (!model) throw new Error('El modelo no está cargado');
  const rate = model.config.ae.sample_rate;
  const parts: Float32Array[] = [];
  for (const chunk of chunkText(request.text)) {
    if (parts.length) parts.push(new Float32Array(Math.floor(CHUNK_SILENCE_SECONDS * rate)));
    parts.push(await synthesizeChunk(model, chunk, request.speed, request.steps));
  }
  const samples = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    samples.set(part, offset);
    offset += part.length;
  }
  reply({ type: 'audio', id: request.id, samples, sampleRate: rate }, [samples.buffer]);
}

self.onmessage = async (event: MessageEvent<SupertonicRequest>) => {
  const request = event.data;
  try {
    if (request.type === 'init') await init(request.files, request.threads);
    else await synth(request);
  } catch (error) {
    reply({ type: 'error', id: request.type === 'synth' ? request.id : 0, message: String(error) });
  }
};
