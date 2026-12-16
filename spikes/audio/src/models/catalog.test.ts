import { describe, expect, it } from 'vitest';
import { COMMUNITY_OWNER, PIPER_REVISION, PIPER_VOICES } from './catalog';

const official = PIPER_VOICES.filter((voice) => voice.revision === PIPER_REVISION);
const community = PIPER_VOICES.filter((voice) => voice.revision !== PIPER_REVISION);
const files = official.flatMap((voice) => [voice.model, voice.config]);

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
    const attributed = official.filter((voice) => voice.attribution).map((voice) => voice.id);
    expect(attributed).toEqual(['es_ES-sharvard-medium-F', 'es_ES-sharvard-medium-M']);
  });

  it('pins the community voices to a commit of their own repository, with hashes', () => {
    expect(community.map((voice) => voice.id)).toEqual([
      'es_ES-angelina-e1199-medium',
      'es_ES-angelina-e1199-medium-ns5',
      'es_ES-angelina-e1199-medium-ns333',
      'es_ES-victor-mejor_mos-medium',
      'es_ES-victor-mejor_mos-medium-ns5',
      'es_ES-victor-mejor_mos-medium-ns333',
      'es_ES-epachuko-ultimo-medium',
    ]);
    for (const voice of community) {
      expect(voice.revision).toMatch(/^[0-9a-f]{40}$/);
      for (const file of [voice.model, voice.config]) {
        expect(file.url).toContain(`https://huggingface.co/${COMMUNITY_OWNER}/`);
        expect(file.url).toContain(`/resolve/${voice.revision}/`);
        expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
    }
  });

  it('credits the LibriVox reader and warns about the provenance of the community voices', () => {
    for (const voice of community) {
      expect(voice.license).toMatch(/CC0/);
      expect(voice.license).toMatch(/cuenta personal reciente/);
      expect(voice.attribution).toMatch(/LibriVox/);
    }
    expect(community[0].attribution).toMatch(/Karen Savage/);
    expect(community[3].attribution).toMatch(/Victor Villarraza/);
  });

  it('shares one download between a voice and its noise_scale variants', () => {
    const [angelina, half, third] = community;
    expect(half.model).toBe(angelina.model);
    expect(third.config).toBe(angelina.config);
    expect([angelina.noiseScale, half.noiseScale, third.noiseScale]).toEqual([
      undefined,
      0.5,
      0.333,
    ]);
  });
});
