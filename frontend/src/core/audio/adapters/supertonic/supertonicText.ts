/*
 * Adapted from web/helper.js of supertone-inc/supertonic (commit 1e9799e), MIT License,
 * Copyright (c) 2025 Supertone Inc. Changes: TypeScript, typed arrays instead of nested arrays,
 * Spanish only and a chunk split that keeps Spanish abbreviations together.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT
 * OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import { normalizeSpanish } from '@/core/audio/text/spanishNormalizer';

/** Languages of Supertonic 2 (model card). Podcuaderno only uses Spanish. */
export const SUPERTONIC_LANGUAGES = ['en', 'ko', 'es', 'pt', 'fr'] as const;
export type SupertonicLanguage = (typeof SUPERTONIC_LANGUAGES)[number];

/** Longest chunk the example sends to the model at once (300 characters, 120 in Korean). */
export const MAX_CHUNK = 300;

const EMOJI =
  /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;

const REPLACEMENTS: readonly (readonly [string, string])[] = [
  ['–', '-'],
  ['‑', '-'],
  ['—', '-'],
  ['_', ' '],
  ['“', '"'],
  ['”', '"'],
  ['‘', "'"],
  ['’', "'"],
  ['´', "'"],
  ['`', "'"],
  ['[', ' '],
  [']', ' '],
  ['|', ' '],
  ['/', ' '],
  ['#', ' '],
  ['→', ' '],
  ['←', ' '],
];

/** The example's text clean-up, then the language tags the model expects: `<es>…</es>`. */
export function preprocessText(input: string, language: SupertonicLanguage): string {
  let text = input.normalize('NFKD').replace(EMOJI, '');
  for (const [from, to] of REPLACEMENTS) text = text.replaceAll(from, to);
  text = text.replace(/[♥☆♡©\\]/g, '');
  text = text
    .replace(/ ,/g, ',')
    .replace(/ \./g, '.')
    .replace(/ !/g, '!')
    .replace(/ \?/g, '?')
    .replace(/ ;/g, ';')
    .replace(/ :/g, ':')
    .replace(/ '/g, "'");
  while (text.includes('""')) text = text.replace('""', '"');
  while (text.includes("''")) text = text.replace("''", "'");
  text = text.replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'"')\]}…。」』】〉》›»]$/.test(text)) text += '.';
  return `<${language}>${text}</${language}>`;
}

/** Character ids through `unicode_indexer.json` (index = UTF-16 code unit, -1 when unknown). */
export function textToIds(text: string, indexer: readonly number[]): BigInt64Array {
  const ids = new BigInt64Array(text.length);
  for (let index = 0; index < text.length; index++) {
    const code = text.codePointAt(index)!;
    ids[index] = BigInt(code < indexer.length ? indexer[code] : -1);
  }
  return ids;
}

const ABBREVIATION =
  /(?:\b(?:Sr|Sra|Srta|Dr|Dra|Lic|Ing|Prof|etc|pág|núm|aprox|p\. ej|EE\. UU)\.|\b[A-ZÁÉÍÓÚÑ]\.)$/u;

/**
 * Splits a text into chunks of at most `max` characters at sentence ends, as the example does,
 * without cutting after a Spanish abbreviation such as «Dr.» or «etc.».
 */
export function chunkText(text: string, max = MAX_CHUNK): string[] {
  const chunks: string[] = [];
  for (const paragraph of text
    .trim()
    .split(/\n\s*\n+/)
    .map((part) => part.trim())
    .filter(Boolean)) {
    const sentences: string[] = [];
    let current = '';
    for (const piece of paragraph.split(/(?<=[.!?])\s+/)) {
      current = current ? `${current} ${piece}` : piece;
      if (!ABBREVIATION.test(current)) {
        sentences.push(current);
        current = '';
      }
    }
    if (current) sentences.push(current);
    let chunk = '';
    for (const sentence of sentences) {
      if (chunk && chunk.length + sentence.length + 1 > max) {
        chunks.push(chunk);
        chunk = sentence;
      } else {
        chunk = chunk ? `${chunk} ${sentence}` : sentence;
      }
    }
    chunks.push(chunk);
  }
  return chunks;
}

/**
 * What the model receives for a text to listen to: the Spanish normalization, the chunks of at most
 * 300 characters and the example's clean-up with the `<es>` tags (ADR-0021). It is pure, so the
 * key of a segment can be computed without loading the model.
 */
export function prepareSupertonicText(text: string): string[] {
  return chunkText(normalizeSpanish(text)).map((chunk) => preprocessText(chunk, 'es'));
}
