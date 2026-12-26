/*
 * The ONNX Runtime side of Supertonic 2, adapted from web/helper.js of supertone-inc/supertonic
 * (commit 1e9799e), MIT License, Copyright (c) 2025 Supertone Inc. (full notice in
 * supertonicText.ts). It only runs the graphs; the flow lives in supertonicEngine.ts, which the
 * unit tests cover with a fake runtime. This file is checked by the @voz-real test.
 */
import * as ort from 'onnxruntime-web/wasm';
import type { ModelFile, SupertonicFiles } from '@/core/audio/models/catalog';
import type { CreateSupertonicRuntime, EncodedText, SupertonicRuntime } from './supertonicEngine';
import { textToIds } from './supertonicText';
import { ORT_WASM_FILE } from './vendor';

interface Config {
  readonly ae: { readonly sample_rate: number; readonly base_chunk_size: number };
  readonly ttl: { readonly latent_dim: number; readonly chunk_compress_factor: number };
}

interface StyleJson {
  readonly style_ttl: { readonly dims: number[]; readonly data: unknown[] };
  readonly style_dp: { readonly dims: number[]; readonly data: unknown[] };
}

interface OrtEncodedText extends EncodedText {
  readonly ids: ort.Tensor;
  readonly mask: ort.Tensor;
  readonly embedding: ort.Tensor;
}

/** Threads for WebAssembly: up to 4 when the page is cross-origin isolated, else 1 (ADR-0018). */
export function availableThreads(): number {
  if (!globalThis.crossOriginIsolated) return 1;
  return Math.max(1, Math.min(4, navigator.hardwareConcurrency || 1));
}

function styleTensor(style: StyleJson['style_ttl']): ort.Tensor {
  return new ort.Tensor(
    'float32',
    Float32Array.from(style.data.flat(Infinity) as number[]),
    style.dims,
  );
}

function ones(length: number): ort.Tensor {
  return new ort.Tensor('float32', new Float32Array(length).fill(1), [1, 1, length]);
}

export const createOrtRuntime: CreateSupertonicRuntime = async (
  files: SupertonicFiles,
  load: (file: ModelFile) => Promise<ArrayBuffer>,
  threads: number,
): Promise<SupertonicRuntime> => {
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM_FILE };
  ort.env.wasm.numThreads = threads;
  ort.env.wasm.proxy = false;
  const json = async <T>(file: ModelFile) =>
    JSON.parse(new TextDecoder().decode(await load(file))) as T;
  // One graph at a time, so the bytes of one can be collected before the next is read.
  const session = async (file: ModelFile) =>
    ort.InferenceSession.create(new Uint8Array(await load(file)), {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    });

  const config = await json<Config>(files.config);
  const indexer = await json<number[]>(files.indexer);
  const style = await json<StyleJson>(files.style);
  const styleTtl = styleTensor(style.style_ttl);
  const styleDp = styleTensor(style.style_dp);
  const durationPredictor = await session(files.durationPredictor);
  const textEncoder = await session(files.textEncoder);
  const vectorEstimator = await session(files.vectorEstimator);
  const vocoder = await session(files.vocoder);
  const latentChannels = config.ttl.latent_dim * config.ttl.chunk_compress_factor;

  const latentTensor = (latent: Float32Array, frames: number) =>
    new ort.Tensor('float32', latent, [1, latentChannels, frames]);

  return {
    sampleRate: config.ae.sample_rate,
    latentChannels,
    samplesPerFrame: config.ae.base_chunk_size * config.ttl.chunk_compress_factor,
    textToIds: (prepared) => textToIds(prepared, indexer),
    async duration(ids) {
      const result = await durationPredictor.run({
        text_ids: new ort.Tensor('int64', ids, [1, ids.length]),
        style_dp: styleDp,
        text_mask: ones(ids.length),
      });
      return (result.duration.data as Float32Array)[0];
    },
    async encode(ids): Promise<OrtEncodedText> {
      const idsTensor = new ort.Tensor('int64', ids, [1, ids.length]);
      const mask = ones(ids.length);
      const result = await textEncoder.run({
        text_ids: idsTensor,
        style_ttl: styleTtl,
        text_mask: mask,
      });
      return { length: ids.length, ids: idsTensor, mask, embedding: result.text_emb };
    },
    async denoise(latent, frames, text, step, steps) {
      const encoded = text as OrtEncodedText;
      const result = await vectorEstimator.run({
        noisy_latent: latentTensor(latent, frames),
        text_emb: encoded.embedding,
        style_ttl: styleTtl,
        latent_mask: ones(frames),
        text_mask: encoded.mask,
        current_step: new ort.Tensor('float32', Float32Array.of(step), [1]),
        total_step: new ort.Tensor('float32', Float32Array.of(steps), [1]),
      });
      return new Float32Array(result.denoised_latent.data as Float32Array);
    },
    async vocode(latent, frames) {
      const result = await vocoder.run({ latent: latentTensor(latent, frames) });
      return new Float32Array(result.wav_tts.data as Float32Array);
    },
    async release() {
      await Promise.all(
        [durationPredictor, textEncoder, vectorEstimator, vocoder].map((graph) => graph.release()),
      );
    },
  };
};
