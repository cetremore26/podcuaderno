import { describe, expect, it } from 'vitest';
import { PIPER_REVISION, PIPER_VOICES } from './catalog';

const files = PIPER_VOICES.flatMap((voice) => [voice.model, voice.config]);

describe('the voice catalog', () => {
  it('pins every file to the checked revision', () => {
    for (const file of files) {
      expect(file.url).toContain(`/resolve/${PIPER_REVISION}/`);
    }
  });

  it('never points to main, a tag or a mirror', () => {
    for (const file of files) {
      expect(file.url).not.toMatch(/\/resolve\/(main|v\d)/);
      expect(file.url).not.toContain('diffusionstudio');
      expect(file.url.startsWith('https://huggingface.co/rhasspy/piper-voices/')).toBe(true);
    }
  });

  it('has a full hash and a size for every file', () => {
    for (const file of files) {
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(file.md5).toMatch(/^[0-9a-f]{32}$/);
      expect(file.bytes).toBeGreaterThan(0);
    }
  });

  it('lists the Latin American voice first and a voice from Spain', () => {
    expect(PIPER_VOICES[0].id).toBe('es_MX-ald-medium');
    expect(PIPER_VOICES.some((voice) => voice.accent === 'España')).toBe(true);
  });

  it('asks for attribution only where the licence requires it', () => {
    const attributed = PIPER_VOICES.filter((voice) => voice.attribution).map((voice) => voice.id);
    expect(attributed).toEqual(['es_ES-sharvard-medium-F', 'es_ES-sharvard-medium-M']);
  });
});
