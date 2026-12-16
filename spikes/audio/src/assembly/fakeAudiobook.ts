import {
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  type MetadataTags,
} from 'mediabunny';
import type { AacTrack } from './aacEncoder';
import { audioSpecificConfig } from './audioSpecificConfig';
import { assembleAudiobook, type ChapterMark } from './m4bAssembler';

/** Test helpers: an audiobook built in Node with a fake encoder (WebCodecs is browser-only). */
export const FAKE_RATE = 22_050;
const RATE = FAKE_RATE;

/** Stands in for the AAC encoder in Node: one fake 20-byte packet per 1024 samples. */
export function fakeAacTrack(): AacTrack {
  const source = new EncodedAudioPacketSource('aac');
  let pending = 0;
  let frames = 0;
  return {
    label: 'fake-aac',
    source,
    fileRate: RATE,
    async write(samples) {
      pending += samples.length;
      while (pending >= 1024) {
        pending -= 1024;
        const packet = new EncodedPacket(
          new Uint8Array(20).fill(frames % 251),
          'key',
          (frames * 1024) / RATE,
          1024 / RATE,
        );
        await source.add(
          packet,
          frames === 0
            ? {
                decoderConfig: {
                  codec: 'mp4a.40.2',
                  sampleRate: RATE,
                  numberOfChannels: 1,
                  description: audioSpecificConfig(RATE, 1),
                },
              }
            : undefined,
        );
        frames += 1;
      }
    },
    async close() {
      source.close();
    },
  };
}

export async function buildFake(
  seconds: number[],
  metadata?: MetadataTags,
): Promise<{ bytes: Uint8Array; starts: number[]; chapters: ChapterMark[] }> {
  const target = new BufferTarget();
  const stats = await assembleAudiobook({
    target,
    track: fakeAacTrack(),
    inputRate: RATE,
    metadata,
    chapters: seconds.map((length, index) => ({
      title: `Capítulo ${index + 1}`,
      samples: () => new Float32Array(Math.round(length * RATE)),
    })),
  });
  return {
    bytes: new Uint8Array(target.buffer!),
    starts: stats.chapters.map((chapter) => chapter.start),
    chapters: stats.chapters,
  };
}
