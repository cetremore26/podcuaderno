/**
 * WAV files of the segments: PCM, 16 bits, mono (ADR-0021 §7). The header goes last when a segment
 * is written, so a file whose header does not match its size was cut short and is not valid.
 */

export const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;

export interface WavInfo {
  readonly sampleRate: number;
  readonly dataBytes: number;
}

function writeText(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index++) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

function readText(view: DataView, offset: number, length: number): string {
  let text = '';
  for (let index = 0; index < length; index++) {
    text += String.fromCharCode(view.getUint8(offset + index));
  }
  return text;
}

/** The 44-byte header of a mono 16-bit PCM file with `dataBytes` of samples. */
export function wavHeader(dataBytes: number, sampleRate: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(WAV_HEADER_BYTES);
  const view = new DataView(header.buffer);
  writeText(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeText(view, 8, 'WAVE');
  writeText(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true);
  view.setUint16(32, BYTES_PER_SAMPLE, true);
  view.setUint16(34, 16, true);
  writeText(view, 36, 'data');
  view.setUint32(40, dataBytes, true);
  return header;
}

/** Samples between -1 and 1 as little-endian 16-bit integers. */
export function toPcm16(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(samples.length * BYTES_PER_SAMPLE);
  const view = new DataView(bytes.buffer);
  samples.forEach((sample, index) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(index * BYTES_PER_SAMPLE, Math.round(clamped * 0x7fff), true);
  });
  return bytes;
}

/** A whole WAV file, header first. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array<ArrayBuffer> {
  const data = toPcm16(samples);
  const file = new Uint8Array(WAV_HEADER_BYTES + data.length);
  file.set(wavHeader(data.length, sampleRate));
  file.set(data, WAV_HEADER_BYTES);
  return file;
}

/**
 * Reads the header of a file of `fileBytes` bytes; null unless it is a mono 16-bit PCM WAV whose
 * sizes match the file, which means it was written to the end.
 */
export function readWavHeader(header: Uint8Array, fileBytes: number): WavInfo | null {
  if (header.length < WAV_HEADER_BYTES) return null;
  const view = new DataView(header.buffer, header.byteOffset, WAV_HEADER_BYTES);
  const dataBytes = view.getUint32(40, true);
  const valid =
    readText(view, 0, 4) === 'RIFF' &&
    readText(view, 8, 4) === 'WAVE' &&
    readText(view, 12, 4) === 'fmt ' &&
    readText(view, 36, 4) === 'data' &&
    view.getUint16(20, true) === 1 &&
    view.getUint16(22, true) === 1 &&
    view.getUint16(34, true) === 16 &&
    view.getUint32(4, true) === fileBytes - 8 &&
    dataBytes === fileBytes - WAV_HEADER_BYTES;
  return valid ? { sampleRate: view.getUint32(24, true), dataBytes } : null;
}

/** The samples of a whole WAV file, or null if it is not a complete one. */
export function decodeWav(file: Uint8Array): { samples: Float32Array; sampleRate: number } | null {
  const info = readWavHeader(file, file.length);
  if (!info) return null;
  const view = new DataView(file.buffer, file.byteOffset + WAV_HEADER_BYTES, info.dataBytes);
  const samples = new Float32Array(info.dataBytes / BYTES_PER_SAMPLE);
  for (let index = 0; index < samples.length; index++) {
    samples[index] = view.getInt16(index * BYTES_PER_SAMPLE, true) / 0x7fff;
  }
  return { samples, sampleRate: info.sampleRate };
}

/** Seconds of audio in a file. */
export function wavSeconds(info: WavInfo): number {
  return info.dataBytes / BYTES_PER_SAMPLE / info.sampleRate;
}
