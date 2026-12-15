// Piper inference worker: phoneme ids in, Float32 PCM out. Uses the plain WebAssembly build of
// ONNX Runtime Web (no JSEP, no WebGPU), which is the one that stays stable on Safari 26 (plan §1.1).
import * as ort from 'onnxruntime-web/wasm';
import { loadModelFile } from '../../models/modelCache';
import type { ModelFile } from '../../models/catalog';

export type TtsRequest =
  | { type: 'init'; model: ModelFile; threads: number }
  | {
      type: 'synth';
      id: number;
      ids: number[];
      speakerId: number | null;
      scales: [noiseScale: number, lengthScale: number, noiseW: number];
    };

export type TtsResponse =
  | { type: 'ready'; initSeconds: number; threads: number }
  | { type: 'audio'; id: number; samples: Float32Array }
  | { type: 'error'; id?: number; message: string };

let session: ort.InferenceSession | null = null;

function reply(message: TtsResponse, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage(message, transfer);
}

async function init(model: ModelFile, threads: number) {
  const started = performance.now();
  ort.env.wasm.wasmPaths = '/vendor/ort/';
  ort.env.wasm.numThreads = threads;
  ort.env.wasm.proxy = false;
  const bytes = await loadModelFile(model);
  session = await ort.InferenceSession.create(new Uint8Array(bytes), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  reply({ type: 'ready', initSeconds: (performance.now() - started) / 1000, threads });
}

async function synth(request: Extract<TtsRequest, { type: 'synth' }>) {
  if (!session) throw new Error('La sesión no está lista');
  const length = request.ids.length;
  const feeds: Record<string, ort.Tensor> = {
    input: new ort.Tensor('int64', BigInt64Array.from(request.ids, BigInt), [1, length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from(request.scales), [3]),
  };
  if (request.speakerId !== null) {
    feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(request.speakerId)]), [1]);
  }
  const results = await session.run(feeds);
  const output = results[session.outputNames[0]];
  const samples = new Float32Array(output.data as Float32Array);
  for (const tensor of Object.values(results)) tensor.dispose();
  reply({ type: 'audio', id: request.id, samples }, [samples.buffer]);
}

self.onmessage = async (event: MessageEvent<TtsRequest>) => {
  const request = event.data;
  try {
    if (request.type === 'init') await init(request.model, request.threads);
    else await synth(request);
  } catch (error) {
    reply({
      type: 'error',
      id: request.type === 'synth' ? request.id : undefined,
      message: String(error),
    });
  }
};
