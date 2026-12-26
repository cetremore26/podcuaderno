import type { SegmentWriter } from '@/core/audio/ports/AudioStore';
import { toPcm16, WAV_HEADER_BYTES, wavHeader } from '@/core/audio/pcm/wav';
import type { SyncAccessHandle } from './opfsHandles';

/**
 * Writes a WAV segment through a synchronous access handle (Safari 16.4+, Chrome, Firefox): the
 * samples first, then the header, each followed by `flush()`. The header is what confirms the file
 * (ADR-0021 §7), so a file cut short keeps an empty header and is known to be incomplete.
 */
export class SyncSegmentWriter implements SegmentWriter {
  private readonly handle: SyncAccessHandle;
  private readonly sampleRate: number;
  private readonly discard: () => Promise<void>;
  private dataBytes = 0;
  private open = true;

  constructor(handle: SyncAccessHandle, sampleRate: number, discard: () => Promise<void>) {
    this.handle = handle;
    this.sampleRate = sampleRate;
    this.discard = discard;
    handle.write(new Uint8Array(WAV_HEADER_BYTES), { at: 0 });
  }

  write(samples: Float32Array): void {
    this.ensureOpen();
    const bytes = toPcm16(samples);
    this.handle.write(bytes, { at: WAV_HEADER_BYTES + this.dataBytes });
    this.dataBytes += bytes.length;
  }

  commit(): void {
    this.ensureOpen();
    this.handle.flush();
    this.handle.write(wavHeader(this.dataBytes, this.sampleRate), { at: 0 });
    this.handle.flush();
    this.close();
  }

  async abort(): Promise<void> {
    if (this.open) this.close();
    await this.discard();
  }

  private close(): void {
    this.open = false;
    this.handle.close();
  }

  private ensureOpen(): void {
    if (!this.open) throw new Error('El segmento ya se cerró');
  }
}
