/**
 * Deterministic speech-like audio for the memory test (plan §2.5): a voiced buzz with a moving pitch
 * and formant-like harmonics, cut into syllables and words with pauses. It is not speech, but it has
 * the same rate, level and pauses, so the AAC encoder and the file sizes behave as with a voice.
 */

/** mulberry32: a tiny seeded PRNG, so every run produces the same audio. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `seconds` of synthetic speech for chapter `index` (same index, same audio). */
export function syntheticSpeech(index: number, seconds: number, sampleRate: number): Float32Array {
  const random = seededRandom(index + 1);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  let cursor = Math.round(0.3 * sampleRate);
  let phase = 0;
  while (cursor < out.length) {
    const words = 3 + Math.floor(random() * 8);
    for (let word = 0; word < words && cursor < out.length; word++) {
      const syllables = 1 + Math.floor(random() * 4);
      for (let syllable = 0; syllable < syllables && cursor < out.length; syllable++) {
        const length = Math.round((0.12 + random() * 0.14) * sampleRate);
        const pitch = 105 + random() * 90;
        const formant = 2 + Math.floor(random() * 4);
        for (let i = 0; i < length && cursor < out.length; i++, cursor++) {
          const envelope = Math.sin((Math.PI * i) / length);
          phase += (2 * Math.PI * pitch) / sampleRate;
          let value = 0;
          for (let harmonic = 1; harmonic <= 6; harmonic++) {
            value += Math.sin(phase * harmonic) / (1 + Math.abs(harmonic - formant));
          }
          out[cursor] = 0.18 * envelope * value + 0.01 * (random() - 0.5);
        }
      }
      cursor += Math.round((0.05 + random() * 0.1) * sampleRate);
    }
    cursor += Math.round((0.3 + random() * 0.4) * sampleRate);
  }
  return out;
}
