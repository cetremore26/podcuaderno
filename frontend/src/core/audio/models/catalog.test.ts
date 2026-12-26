import { describe, expect, it } from 'vitest';
import { downloadBytes, SUPERTONIC_F3_INT8, voiceFiles } from './catalog';

describe('voice catalog', () => {
  const files = voiceFiles(SUPERTONIC_F3_INT8);

  it('downloads every file from Hugging Face at a fixed revision, never main', () => {
    expect(files).toHaveLength(7);
    for (const model of files) {
      const match = /^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/([0-9a-f]+)\//.exec(
        model.url,
      );
      expect(match?.[1], model.url).toMatch(/^[0-9a-f]{40}$/);
      expect(model.url).not.toContain('/main/');
    }
  });

  it('checks every file against a SHA-256 and knows its size', () => {
    for (const model of files) {
      expect(model.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(model.bytes).toBeGreaterThan(0);
    }
  });

  it('names both revisions in the revision of the voice', () => {
    expect(SUPERTONIC_F3_INT8.revision).toMatch(/^[0-9a-f]{40}\+[0-9a-f]{40}$/);
  });

  it('downloads about 92 MB', () => {
    expect(Math.round(downloadBytes(SUPERTONIC_F3_INT8) / 2 ** 20)).toBe(92);
  });
});
