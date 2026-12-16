/**
 * From espeak-ng phonemes to the ids a Piper 1.5+ voice expects (the same steps as `piper_tts`
 * 1.9.1: `phonemize_espeak.py` and `phoneme_ids.py`).
 *
 * The browser phonemizer (`piper_phonemize` in WebAssembly) bundles an older espeak-ng than
 * `piper_tts`. Compared on the whole corpus, the only differences are (1) it returns every
 * sentence in one list and (2) it does not write the palatal glide `ʲ` that the newer espeak-ng
 * puts after an `i` followed by another vowel ("tenía" → `tenˈiʲa`). Both are fixed here, so the
 * ids match what the voices were trained on.
 */

export interface PhonemeConfig {
  /** `phoneme_id_map` of the voice's `.onnx.json`. */
  readonly phonemeIdMap: Readonly<Record<string, readonly number[]>>;
  /** `vowel_clusters` of the voice's `.onnx.json`, e.g. `[["a", "ɪ"], ["e", "ɪ"]]`. */
  readonly vowelClusters: readonly (readonly string[])[];
}

export const BOS = '^';
export const EOS = '$';
export const PAD = '_';

const SENTENCE_END = new Set(['.', '?', '!']);
const STRESS_OR_SPACE = new Set([' ', 'ˈ', 'ˌ']);
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'ɛ', 'ɔ']);
const GLIDE = 'ʲ';

/**
 * Splits the phonemes of a whole text into sentences. The phonemizer keeps the terminator of each
 * clause and adds a space after it unless the clause ends a sentence, so a terminator that is not
 * followed by a space is a sentence boundary.
 */
export function splitSentences(phonemes: readonly string[]): string[][] {
  const sentences: string[][] = [];
  let current: string[] = [];
  phonemes.forEach((phoneme, index) => {
    current.push(phoneme);
    if (SENTENCE_END.has(phoneme) && phonemes[index + 1] !== ' ') {
      sentences.push(current);
      current = [];
    }
  });
  if (current.some((phoneme) => phoneme.trim() !== '')) sentences.push(current);
  return sentences;
}

/** Adds `ʲ` after an `i` whose next sound (skipping spaces and stress marks) is a vowel. */
export function insertHiatusGlides(phonemes: readonly string[]): string[] {
  const out: string[] = [];
  phonemes.forEach((phoneme, index) => {
    out.push(phoneme);
    if (phoneme !== 'i' || phonemes[index + 1] === GLIDE) return;
    let next = index + 1;
    while (next < phonemes.length && STRESS_OR_SPACE.has(phonemes[next])) next++;
    if (next < phonemes.length && VOWELS.has(phonemes[next])) out.push(GLIDE);
  });
  return out;
}

/** Merges adjacent phonemes that form a known vowel cluster ("a" + "ɪ" → "aɪ"), longest first. */
export function mergeVowelClusters(
  phonemes: readonly string[],
  clusters: readonly (readonly string[])[],
): string[] {
  if (clusters.length === 0) return [...phonemes];
  const byLength = [...clusters].sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let index = 0;
  while (index < phonemes.length) {
    const match = byLength.find(
      (cluster) =>
        cluster.length > 1 && cluster.every((part, offset) => phonemes[index + offset] === part),
    );
    if (match) {
      out.push(match.join(''));
      index += match.length;
    } else {
      out.push(phonemes[index]);
      index += 1;
    }
  }
  return out;
}

/** `^`, then every known phoneme followed by the pad `_`, then `$` (unknown phonemes are skipped). */
export function phonemesToIds(
  phonemes: readonly string[],
  idMap: PhonemeConfig['phonemeIdMap'],
): number[] {
  const ids = [...idMap[BOS], ...idMap[PAD]];
  for (const phoneme of phonemes) {
    const id = idMap[phoneme];
    if (!id) continue;
    ids.push(...id, ...idMap[PAD]);
  }
  ids.push(...idMap[EOS]);
  return ids;
}

export interface PreparedSentence {
  readonly phonemes: string[];
  readonly ids: number[];
}

/** The whole pipeline for the phonemes of one text: sentences, glides, clusters and ids. */
export function prepareSentences(
  rawPhonemes: readonly string[],
  config: PhonemeConfig,
): PreparedSentence[] {
  return splitSentences(rawPhonemes).map((sentence) => {
    const phonemes = mergeVowelClusters(insertHiatusGlides(sentence), config.vowelClusters);
    return { phonemes, ids: phonemesToIds(phonemes, config.phonemeIdMap) };
  });
}
