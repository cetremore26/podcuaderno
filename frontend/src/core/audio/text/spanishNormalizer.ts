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

/** A period that also ends the sentence stays unless a lowercase word follows. */
const KEEPS_PERIOD = '(?!\\s+[a-záéíóúñ])';

function abbreviation(pattern: string, words: string): (readonly [RegExp, string])[] {
  return [
    [new RegExp(`${pattern}(?=\\s+[a-záéíóúñ])`, 'g'), words],
    [new RegExp(`${pattern}${KEEPS_PERIOD}`, 'g'), `${words}.`],
  ];
}

const ABBREVIATIONS: readonly (readonly [RegExp, string])[] = [
  [/\bp\. ?ej\./g, 'por ejemplo'],
  ...abbreviation('\\betc\\.', 'etcétera'),
  ...abbreviation('\\ba\\. ?C\\.', 'antes de Cristo'),
  ...abbreviation('\\bd\\. ?C\\.', 'después de Cristo'),
  [/\bvs\.? /g, 'versus '],
  [/\b[Nn]\.? ?º ?/g, 'número '],
  [/\bDra\./g, 'doctora'],
  [/\bDr\./g, 'doctor'],
  [/\bSra\./g, 'señora'],
  [/\bSr\./g, 'señor'],
];

/** Units after a number: the singular, with its article, for exactly one. */
const UNITS: readonly (readonly [string, string, string])[] = [
  ['km/h', 'un kilómetro por hora', 'kilómetros por hora'],
  ['km', 'un kilómetro', 'kilómetros'],
  ['kg', 'un kilogramo', 'kilogramos'],
  ['cm', 'un centímetro', 'centímetros'],
  ['mm', 'un milímetro', 'milímetros'],
  ['mg', 'un miligramo', 'miligramos'],
  ['ml', 'un mililitro', 'mililitros'],
  ['mL', 'un mililitro', 'mililitros'],
  ['MB', 'un megabyte', 'megabytes'],
  ['GB', 'un gigabyte', 'gigabytes'],
  ['min', 'un minuto', 'minutos'],
  ['h', 'una hora', 'horas'],
  ['°C', 'un grado Celsius', 'grados Celsius'],
  ['°F', 'un grado Fahrenheit', 'grados Fahrenheit'],
  ['°', 'un grado', 'grados'],
  ['%', 'uno por ciento', 'por ciento'],
];

function units(input: string): string {
  let text = input;
  for (const [symbol, one, many] of UNITS) {
    const escaped = symbol.replace(/[/%]/g, '\\$&');
    const end = /\w$/.test(symbol) ? '\\b' : '';
    text = text.replace(
      new RegExp(`(\\d+(?:[.,]\\d+)*)\\s?${escaped}${end}`, 'g'),
      (_, amount: string) => (amount === '1' ? one : `${amount} ${many}`),
    );
  }
  return text;
}

/** Signs of formulas and comparisons, read only between spaces or numbers. */
const SIGNS: readonly (readonly [RegExp, string])[] = [
  [/\s*≥\s*/g, ' mayor o igual que '],
  [/\s*≤\s*/g, ' menor o igual que '],
  [/\s*≠\s*/g, ' distinto de '],
  [/\s*±\s*/g, ' más o menos '],
  [/\s*→\s*/g, ' produce '],
  [/(\d)\s*[×x]\s*(?=\d)/g, '$1 por '],
  [/\s×\s/g, ' por '],
  [/\s<\s/g, ' menor que '],
  [/\s>\s/g, ' mayor que '],
  [/\s=\s/g, ' igual a '],
  [/\s\+\s/g, ' más '],
];

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function dateToWords(match: string, day: string, month: string, year: string): string {
  const dayValue = Number(day);
  const monthValue = Number(month);
  if (dayValue < 1 || dayValue > 31 || monthValue < 1 || monthValue > 12) return match;
  const dayWords = dayValue === 1 ? 'primero' : numberToWords(dayValue);
  return `${dayWords} de ${MONTHS[monthValue - 1]} de ${numberToWords(Number(year))}`;
}

/** 15/03/2024, 15-03-2024 and 2024-03-15 → «quince de marzo de dos mil veinticuatro». */
function dates(text: string): string {
  return text
    .replace(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g, dateToWords)
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (match, year: string, month: string, day: string) =>
      dateToWords(match, day, month, year),
    );
}

/** The feminine of «uno», for hours: «la una», «las veintiuna». */
function feminine(words: string): string {
  return words.replace(/uno$/, 'una');
}

/** 14:30 → «catorce y treinta»; 8:00 h → «ocho en punto». */
function times(text: string): string {
  return text.replace(
    /\b([01]?\d|2[0-3]):([0-5]\d)(?:\s?h\b)?/g,
    (_, hours: string, minutes: string) => {
      const hourWords = feminine(numberToWords(Number(hours)));
      const minuteValue = Number(minutes);
      return minuteValue === 0
        ? `${hourWords} en punto`
        : `${hourWords} y ${numberToWords(minuteValue)}`;
    },
  );
}

/** 1.º → «primero», 2.ª → «segunda», 1.er → «primer»; past ten, the cardinal. */
function ordinals(text: string): string {
  return text.replace(/\b(\d+)\.?(º|ª|er\b)/g, (_, digits: string, ending: string) => {
    const value = Number(digits);
    if (value < 1 || value > 10) return numberToWords(value);
    const masculine = ORDINALS[value];
    if (ending === 'ª') return masculine.replace(/o$/, 'a');
    return ending === 'er' ? masculine.replace(/ero$/, 'er') : masculine;
  });
}

/** Web addresses are not read aloud. */
function links(text: string): string {
  return text.replace(/\b(?:https?:\/\/|www\.)\S+?(?=[.,;:!?)]?(?:\s|$))/gi, 'enlace');
}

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
  // $ 5.000 → «5000 pesos»; US$ 20 → «20 dólares».
  text = text.replace(/US\$\s?(\d+(?:,\d+)?)/g, '$1 dólares');
  text = text.replace(/\$\s?(\d+(?:,\d+)?)/g, (_, amount: string) =>
    amount === '1' ? 'un peso' : `${amount} pesos`,
  );
  // 1969-1970 → «1969 a 1970»; a sign before a number is «menos».
  text = text.replace(/(\d)\s?[-–]\s?(?=\d)/g, '$1 a ');
  text = text.replace(/(^|[\s(])[-−–](?=\d)/g, '$1menos ');
  text = text.replace(/\b(\d+),(\d+)\b/g, (_, integer: string, decimals: string) =>
    decimalToWords(integer, decimals),
  );
  return text.replace(/\b\d+\b/g, (match) => numberToWords(Number(match)));
}

export function normalizeSpanish(input: string): string {
  let text = respell(links(input));
  for (const [pattern, replacement] of ABBREVIATIONS) text = text.replace(pattern, replacement);
  text = ordinals(times(dates(text)));
  text = units(text);
  for (const [pattern, replacement] of SIGNS) text = text.replace(pattern, replacement);
  // Letters glued to digits in formulas (H2O, CO2): read them apart.
  text = text.replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)([A-Za-z])/g, '$1 $2');
  text = numbers(text);
  text = romanNumerals(text);
  text = text.replace(/\b[A-ZÑ]{2,6}\b/g, (match) =>
    SPOKEN_ACRONYMS.has(match) ? match : spell(match),
  );
  return text.replace(/\s+/g, ' ').trim();
}
