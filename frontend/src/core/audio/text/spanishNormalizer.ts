/**
 * Spanish text normalization for Supertonic, which reads characters, not phonemes: numbers,
 * percentages, units, common abbreviations and acronyms become words. Ported from the audio spike
 * (ADR-0018); the pronunciation dictionary (HU-13) covers the rest.
 */
import { decimalToWords, numberToWords } from './numberToWords';
import { respell } from './respellings';

const LETTERS: Record<string, string> = {
  A: 'a',
  B: 'be',
  C: 'ce',
  D: 'de',
  E: 'e',
  F: 'efe',
  G: 'ge',
  H: 'hache',
  I: 'i',
  J: 'jota',
  K: 'ka',
  L: 'ele',
  M: 'eme',
  N: 'ene',
  Ñ: 'eñe',
  O: 'o',
  P: 'pe',
  Q: 'cu',
  R: 'erre',
  S: 'ese',
  T: 'te',
  U: 'u',
  V: 'uve',
  W: 'uve doble',
  X: 'equis',
  Y: 'ye',
  Z: 'zeta',
};

/** Acronyms read as a word in Spanish; every other one is spelled letter by letter. */
const SPOKEN_ACRONYMS = new Set(['ONU', 'IVA', 'DANE', 'OTAN', 'UNESCO', 'UNICEF', 'OMS', 'SENA']);

function spell(acronym: string): string {
  return [...acronym].map((letter) => LETTERS[letter]).join(' ');
}

const ABBREVIATIONS: readonly (readonly [RegExp, string])[] = [
  [/\bp\. ?ej\./g, 'por ejemplo'],
  [/\betc\.(?=\s+[a-záéíóúñ])/g, 'etcétera'],
  [/\betc\./g, 'etcétera.'],
  [/\bDra\./g, 'doctora'],
  [/\bDr\./g, 'doctor'],
  [/\bSra\./g, 'señora'],
  [/\bSr\./g, 'señor'],
  [/\bkm\/h\b/g, 'kilómetros por hora'],
  [/°C\b/g, ' grados Celsius'],
  [/(\d)\s?km\b/g, '$1 kilómetros'],
  [/(\d)\s?kg\b/g, '$1 kilogramos'],
  [/(\d)\s?%/g, '$1 por ciento'],
  [/\s=\s/g, ' igual a '],
  [/\s\+\s/g, ' más '],
];

const ORDINALS = [
  '',
  'primero',
  'segundo',
  'tercero',
  'cuarto',
  'quinto',
  'sexto',
  'séptimo',
  'octavo',
  'noveno',
  'décimo',
];
const ROMAN_VALUES: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const ROMAN = /^(?=[IVXLC])C{0,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
/** Capitalized words that start a sentence or a title, never a king's name. */
const NOT_A_NAME = new Set(['El', 'La', 'Los', 'Las', 'Un', 'Una', 'De', 'Del', 'En', 'Tema']);

/** `XIX` → 19; `null` if it is not a well-formed Roman numeral up to 399. */
export function romanToNumber(roman: string): number | null {
  if (!ROMAN.test(roman)) return null;
  let total = 0;
  for (let index = 0; index < roman.length; index++) {
    const value = ROMAN_VALUES[roman[index]];
    const next = ROMAN_VALUES[roman[index + 1]] ?? 0;
    total += value < next ? -value : value;
  }
  return total;
}

/**
 * Roman numerals, which the acronym rule would spell letter by letter: «siglo XIX» → «siglo
 * diecinueve», «título II» → «título dos» and «Fernando VII» → «Fernando séptimo» (a name takes
 * the ordinal up to ten, then the cardinal).
 */
function romanNumerals(text: string): string {
  return text
    .replace(
      /\b(siglos?|tomo|volumen|capítulo|título)\s+([IVXLC]+)\b/gi,
      (match, word: string, roman: string) => {
        const value = romanToNumber(roman);
        return value === null ? match : `${word} ${numberToWords(value)}`;
      },
    )
    .replace(/\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)\s+([IVX]+)\b/g, (match, name: string, roman: string) => {
      const value = romanToNumber(roman);
      if (value === null || NOT_A_NAME.has(name)) return match;
      return `${name} ${value <= 10 ? ORDINALS[value] : numberToWords(value)}`;
    });
}

/** Numbers with signs, ranges and decimals; dates, times and ordinals are already words. */
function numbers(input: string): string {
  // 2.500.000 → 2500000; then a dot between digits is a decimal point (4.2 → 4,2).
  let text = input.replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (match) => match.replaceAll('.', ''));
  text = text.replace(/(?<![\d.,])(\d+)\.(\d+)(?![.,]?\d)/g, '$1,$2');
  // 1969-1970 → «1969 a 1970»; a sign before a number is «menos».
  text = text.replace(/(\d)\s?[-–]\s?(?=\d)/g, '$1 a ');
  text = text.replace(/(^|[\s(])[-−–](?=\d)/g, '$1menos ');
  text = text.replace(/\b(\d+),(\d+)\b/g, (_, integer: string, decimals: string) =>
    decimalToWords(integer, decimals),
  );
  return text.replace(/\b\d+\b/g, (match) => numberToWords(Number(match)));
}

export function normalizeSpanish(input: string): string {
  let text = respell(input);
  for (const [pattern, replacement] of ABBREVIATIONS) text = text.replace(pattern, replacement);
  // Letters glued to digits in formulas (H2O, CO2): read them apart.
  text = text.replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)([A-Za-z])/g, '$1 $2');
  text = numbers(text);
  text = romanNumerals(text);
  text = text.replace(/\b[A-ZÑ]{2,6}\b/g, (match) =>
    SPOKEN_ACRONYMS.has(match) ? match : spell(match),
  );
  return text.replace(/\s+/g, ' ').trim();
}
