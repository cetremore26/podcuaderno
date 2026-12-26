import { decimateByTwo } from './halfBandDecimator';

/** Joins mono clips one after the other. */
export function concat(parts: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** `seconds` of silence at the given sample rate. */
export function silence(seconds: number, sampleRate: number): Float32Array {
  return new Float32Array(Math.round(seconds * sampleRate));
}

/** Sample rate of the stored segments and of the audiobook (ADR-0019, ADR-0021 §7). */
export const STORAGE_SAMPLE_RATE = 22_050;

/** Audio at the rate of the stored segments: 44 100 Hz is halved, 22 050 Hz is kept. */
export function toStorageRate(samples: Float32Array, sampleRate: number): Float32Array {
  if (sampleRate === STORAGE_SAMPLE_RATE) return samples;
  if (sampleRate === 2 * STORAGE_SAMPLE_RATE) return decimateByTwo(samples);
  throw new Error(`Frecuencia de muestreo no admitida: ${sampleRate} Hz`);
}
