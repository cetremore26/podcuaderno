import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  insertHiatusGlides,
  mergeVowelClusters,
  phonemesToIds,
  prepareSentences,
  splitSentences,
} from './phonemes';

interface Fixture {
  readonly cases: readonly {
    readonly text: string;
    readonly wasm: string[];
    readonly expected: readonly { readonly phonemes: string; readonly ids: number[] }[];
  }[];
}

const fixtures: Fixture = JSON.parse(
  readFileSync(new URL('../../../corpus/phoneme-fixtures.json', import.meta.url), 'utf8'),
);

/** The id map and clusters of the Spanish voices at the pinned revision (they are all equal). */
const CLUSTERS = [
  ['a', 'ɪ'],
  ['a', 'ʊ'],
  ['e', 'ɪ'],
  ['o', 'ʊ'],
  ['ɔ', 'ɪ'],
];
const ID_MAP: Record<string, number[]> = (() => {
  const symbols =
    '_^$ !\'(),-.:;?abcdefhijklmnopqrstuvwxyzæçðøħŋœǀǁǂǃɐɑɒɓɔɕɖɗɘəɚɛɜɞɟɠɡɢɣɤɥɦɧɨɪɫɬɭɮɯɰɱɲɳɴɵɶɸɹɺɻɽɾʀʁʂʃʄʈʉʊʋʌʍʎʏʐʑʒʔʕʘʙʛʜʝʟʡʢʲˈˌːˑ˞βθχᵻⱱ0123456789̧̪̯̩̃ʰˤε↓#"↑̺̻gʦX̝̊ɝʷ';
  const map: Record<string, number[]> = {};
  [...symbols].forEach((symbol, index) => (map[symbol] = [index]));
  ['aɪ', 'aʊ', 'ɔɪ', 'eɪ', 'oʊ'].forEach((cluster, index) => (map[cluster] = [161 + index]));
  return map;
})();

describe('phonemes against piper-tts 1.9.1', () => {
  it.each(fixtures.cases.map((fixture) => [fixture.text.slice(0, 40), fixture] as const))(
    '%s…',
    (_, fixture) => {
      const sentences = prepareSentences(fixture.wasm, {
        phonemeIdMap: ID_MAP,
        vowelClusters: CLUSTERS,
      });
      expect(sentences.map((sentence) => sentence.phonemes.join(''))).toEqual(
        fixture.expected.map((sentence) => sentence.phonemes),
      );
      expect(sentences.map((sentence) => sentence.ids)).toEqual(
        fixture.expected.map((sentence) => sentence.ids),
      );
    },
  );
});

describe('the steps', () => {
  it('splits sentences at a terminator not followed by a space', () => {
    expect(splitSentences([...'a, b.c?d'])).toEqual([[...'a, b.'], [...'c?'], ['d']]);
    expect(splitSentences([...'a. '])).toEqual([[...'a. ']]);
    expect(splitSentences([' '])).toEqual([]);
  });

  it('adds the palatal glide after i before a vowel, across spaces and stress marks', () => {
    expect(insertHiatusGlides([...'tenˈia'])).toEqual([...'tenˈiʲa']);
    expect(insertHiatusGlides([...'si ˈel'])).toEqual([...'siʲ ˈel']);
    expect(insertHiatusGlides([...'i ðe'])).toEqual([...'i ðe']);
    expect(insertHiatusGlides([...'iʲa'])).toEqual([...'iʲa']);
  });

  it('merges vowel clusters', () => {
    expect(mergeVowelClusters([...'beɪnte'], CLUSTERS)).toEqual(['b', 'eɪ', 'n', 't', 'e']);
    expect(mergeVowelClusters([...'ab'], [])).toEqual(['a', 'b']);
  });

  it('pads every phoneme and skips unknown ones', () => {
    expect(phonemesToIds(['a', '☃', 'b'], ID_MAP)).toEqual([1, 0, 14, 0, 15, 0, 2]);
  });
});
