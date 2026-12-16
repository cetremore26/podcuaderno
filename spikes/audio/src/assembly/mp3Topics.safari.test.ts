import { BufferTarget, canEncodeAudio } from 'mediabunny';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { encodeTopicMp3, registerMp3Encoder } from './mp3Topics';
import { syntheticSpeech } from './syntheticSpeech';

const RATE = 22_050;

/**
 * Safari's WebCodecs, as seen on an iPhone 15 Pro: it says it encodes MP3 at 48 kHz stereo (the
 * default probe of `canEncodeAudio`) but not at 22 050 Hz mono, the configuration of the spike.
 */
class SafariAudioEncoder {
  static async isConfigSupported(config: AudioEncoderConfig) {
    return { supported: config.sampleRate === 48_000 && config.numberOfChannels === 2, config };
  }
}

beforeAll(() => {
  vi.stubGlobal('AudioEncoder', SafariAudioEncoder);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('registerMp3Encoder on Safari', () => {
  it('registers LAME even when WebCodecs claims MP3 for the default probe', async () => {
    expect(await canEncodeAudio('mp3')).toBe(true);
    await registerMp3Encoder();
    const stats = await encodeTopicMp3({
      target: new BufferTarget(),
      topic: {
        number: 1,
        title: 'Historia',
        chapters: [{ title: 'Concepto 1', samples: () => syntheticSpeech(0, 1, RATE) }],
      },
      album: 'Cuaderno de prueba',
      totalTopics: 1,
      sampleRate: RATE,
      bitrate: 64_000,
    });
    expect(stats.audioSeconds).toBeCloseTo(1, 2);
  }, 30_000);
});
