import { ALL_FORMATS, BufferSource, BufferTarget, Input, MP3 } from 'mediabunny';
import { beforeAll, describe, expect, it } from 'vitest';
import { SPIKE_ARTIST } from './audiobookMetadata';
import {
  diagnoseMp3,
  encodeTopicMp3,
  mp3RowId,
  registerMp3Encoder,
  topicFileName,
  topicTags,
} from './mp3Topics';
import { syntheticSpeech } from './syntheticSpeech';

const RATE = 22_050;

beforeAll(async () => {
  await registerMp3Encoder();
});

describe('topicTags and topicFileName', () => {
  it('uses the topic as the track and the notebook as the album', () => {
    expect(topicTags({ number: 3, title: 'Química' }, 'Cuaderno', 10)).toMatchObject({
      title: '3. Química',
      album: 'Cuaderno',
      artist: SPIKE_ARTIST,
      trackNumber: 3,
      tracksTotal: 10,
    });
    expect(topicFileName('mp3-60', 3)).toBe('mp3-60-tema-03.mp3');
    expect(mp3RowId('mp3-60-tema-03.mp3')).toBe('mp3-60');
  });
});

describe('encodeTopicMp3', () => {
  it('writes a mono MP3 with its ID3 tags and the expected length', async () => {
    const target = new BufferTarget();
    const stats = await encodeTopicMp3({
      target,
      topic: {
        number: 2,
        title: 'Biología celular',
        chapters: [0, 1].map((index) => ({
          title: `Concepto ${index + 1}`,
          samples: () => syntheticSpeech(index, 2, RATE),
        })),
      },
      album: 'Cuaderno de prueba',
      totalTopics: 10,
      sampleRate: RATE,
      bitrate: 64_000,
    });
    expect(stats.audioSeconds).toBeCloseTo(4, 2);

    const bytes = new Uint8Array(target.buffer!);
    expect(String.fromCharCode(...bytes.subarray(0, 3))).toBe('ID3');
    const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
    expect(await input.getFormat()).toBe(MP3);
    const track = (await input.getPrimaryAudioTrack())!;
    expect(track.codec).toBe('mp3');
    expect(track.numberOfChannels).toBe(1);
    expect(track.sampleRate).toBe(RATE);
    const duration = await input.computeDuration();
    expect(duration).toBeGreaterThan(3.9);
    expect(duration).toBeLessThan(4.2);
    const tags = await input.getMetadataTags();
    expect(tags).toMatchObject({
      title: '2. Biología celular',
      album: 'Cuaderno de prueba',
      artist: SPIKE_ARTIST,
      trackNumber: 2,
      tracksTotal: 10,
    });
  }, 30_000);
});

describe('diagnoseMp3', () => {
  it('reports each step of the MP3 path, ending with two seconds encoded in memory', async () => {
    const lines = await diagnoseMp3('/no-se-usa-en-node.js', RATE, 64_000);
    expect(lines).toEqual([
      'AudioEncoder (WebCodecs): no',
      'Registro de LAME: ok',
      'canEncodeAudio mp3 22050 Hz mono 64 kbps: sí',
      expect.stringMatching(/^Codificar 2 s en memoria: ok, \d+ bytes$/),
    ]);
  }, 30_000);
});
