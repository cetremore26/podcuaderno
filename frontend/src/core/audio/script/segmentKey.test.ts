import { describe, expect, it } from 'vitest';
import { segmentKey, sha256Hex, type VoiceSettings } from './segmentKey';
import { buildSpeechScript } from './speechScript';
import type { ConceptForSpeech, NotebookForSpeech, SpeechSegment } from './types';

const voice: VoiceSettings = { voice: 'supertonic-2-F3', modelRevision: 'a'.repeat(40), speed: 1 };

/** Digest that returns its input, to read what the key covers. */
const identity = (text: string) => Promise.resolve(text);
/** Preparation that only trims, as an engine whose normalization ignores spaces. */
const trim = (text: string) => [text.trim()];

function concept(overrides: Partial<ConceptForSpeech> = {}): ConceptForSpeech {
  return {
    id: 'c1',
    title: 'Tablas',
    text: 'Una tabla guarda filas.',
    spokenText: null,
    ...overrides,
  };
}

function conceptSegment(overrides: Partial<ConceptForSpeech> = {}): SpeechSegment {
  const notebook: NotebookForSpeech = {
    id: 'n',
    title: 'n',
    topics: [{ id: 't', title: 'Tema', concepts: [concept(overrides)] }],
  };
  return buildSpeechScript(notebook).segments[1];
}

function key(segment: SpeechSegment, settings: VoiceSettings = voice) {
  return segmentKey(segment, settings, trim, sha256Hex);
}

describe('segmentKey', () => {
  it('covers the format, the voice, the revision, the speed and the prepared texts', async () => {
    const covered = await segmentKey(conceptSegment(), voice, trim, identity);
    expect(JSON.parse(covered)).toEqual({
      format: 1,
      voice: 'supertonic-2-F3',
      modelRevision: 'a'.repeat(40),
      speed: 1,
      parts: [{ text: ['Tablas.'] }, { silence: 0.6 }, { text: ['Una tabla guarda filas.'] }],
    });
  });

  it('is the same when the concept moves or changes its id', async () => {
    const moved = { ...conceptSegment({ id: 'other' }), topicId: 'another topic' };
    expect(await key(moved)).toBe(await key(conceptSegment()));
  });

  it('changes with the title, the text, the text to listen to, the voice or the speed', async () => {
    const original = await key(conceptSegment());
    const changed = [
      await key(conceptSegment({ title: 'Filas' })),
      await key(conceptSegment({ text: 'Otra cosa.' })),
      await key(conceptSegment({ spokenText: 'Una tabla tiene filas.' })),
      await key(conceptSegment(), { ...voice, voice: 'supertonic-2-M3' }),
      await key(conceptSegment(), { ...voice, modelRevision: 'b'.repeat(40) }),
      await key(conceptSegment(), { ...voice, speed: 1.2 }),
    ];
    expect(new Set([original, ...changed]).size).toBe(changed.length + 1);
  });

  it('stays the same when a change leaves the prepared text equal', async () => {
    expect(await key(conceptSegment({ text: '  Una tabla guarda filas.  ' }))).toBe(
      await key(conceptSegment()),
    );
  });
});

describe('sha256Hex', () => {
  it('returns the SHA-256 in lowercase hexadecimal', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
