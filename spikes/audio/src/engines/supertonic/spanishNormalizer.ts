/**
 * Minimal Spanish text normalization for Supertonic, which reads characters, not phonemes: numbers,
 * percentages, units, common abbreviations and acronyms become words (plan §4.2, branch 3). Piper
 * does not need it: espeak-ng already does this.
 */

const UNITS = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'once',
  'doce',
  'trece',
  'catorce',
  'quince',
  'dieciséis',
  'diecisiete',
  'dieciocho',
  'diecinueve',
  'veinte',
  'veintiuno',
  'veintidós',
  'veintitrés',
  'veinticuatro',
  'veinticinco',
  'veintiséis',
  'veintisiete',
  'veintiocho',
  'veintinueve',
];
const TENS = [
  '',
  '',
  '',
  'treinta',
  'cuarenta',
  'cincuenta',
  'sesenta',
  'setenta',
  'ochenta',
  'noventa',
];
const HUNDREDS = [
  '',
  'ciento',
  'doscientos',
  'trescientos',
  'cuatrocientos',
  'quinientos',
  'seiscientos',
  'setecientos',
  'ochocientos',
  'novecientos',
];

function belowThousand(value: number): string {
  if (value === 100) return 'cien';
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(HUNDREDS[hundreds]);
  if (rest > 0 || parts.length === 0) {
    if (rest < 30) parts.push(UNITS[rest]);
    else parts.push(TENS[Math.floor(rest / 10)] + (rest % 10 ? ` y ${UNITS[rest % 10]}` : ''));
  }
  return parts.join(' ');
}

/** «uno» becomes «un» before «mil» and «millones» (veintiún mil, un millón). */
function apocope(words: string): string {
  return words.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
}

/** Cardinal number in words, up to 999 999 999 999. */
export function numberToWords(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value >= 1e12) return String(value);
  if (value < 1000) return belowThousand(value);
  const millions = Math.floor(value / 1e6);
  const thousands = Math.floor((value % 1e6) / 1000);
  const rest = value % 1000;
  const parts: string[] = [];
  if (millions) {
    parts.push(millions === 1 ? 'un millón' : `${apocope(numberToWords(millions))} millones`);
  }
  if (thousands) parts.push(thousands === 1 ? 'mil' : `${apocope(belowThousand(thousands))} mil`);
  if (rest) parts.push(belowThousand(rest));
  return parts.join(' ');
}

/** Decimal part read digit by digit when it starts with zeros: «0,05» → «cero coma cero cinco». */
function decimalToWords(integer: string, decimals: string): string {
  const zeros = /^0*/.exec(decimals)![0].length;
  const rest = decimals.slice(zeros);
  const tail = [...Array(zeros).fill('cero'), ...(rest ? [numberToWords(Number(rest))] : [])];
  return `${numberToWords(Number(integer))} coma ${tail.join(' ')}`;
}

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
  return [...acronym].map((letter) => LETTERS[letter] ?? letter).join(' ');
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

export function normalizeSpanish(input: string): string {
  let text = input;
  for (const [pattern, replacement] of ABBREVIATIONS) text = text.replace(pattern, replacement);
  // Letters glued to digits in formulas (H2O, CO2): read them apart.
  text = text.replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)([A-Za-z])/g, '$1 $2');
  // 2.500.000 → 2500000; 3,5 → «tres coma cinco»; then whole numbers.
  text = text.replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (match) => match.replaceAll('.', ''));
  text = text.replace(/\b(\d+),(\d+)\b/g, (_, integer: string, decimals: string) =>
    decimalToWords(integer, decimals),
  );
  text = text.replace(/\b\d+\b/g, (match) => numberToWords(Number(match)));
  text = text.replace(/\b[A-ZÑ]{2,6}\b/g, (match) =>
    SPOKEN_ACRONYMS.has(match) ? match : spell(match),
  );
  return text.replace(/\s+/g, ' ').trim();
}
