/** Spanish numbers in words, for a voice that reads characters and not numbers (ADR-0018). */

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

/**
 * Decimals as they are said: «3,5» → «tres coma cinco»; leading zeros one by one («0,05» → «cero
 * coma cero cinco»); and more than two decimals digit by digit («3,1416» → «tres coma uno cuatro
 * uno seis»), which is how a long figure is read aloud.
 */
export function decimalToWords(integer: string, decimals: string): string {
  const whole = numberToWords(Number(integer));
  if (decimals.length > 2) {
    return `${whole} coma ${[...decimals].map((digit) => numberToWords(Number(digit))).join(' ')}`;
  }
  const zeros = /^0*/.exec(decimals)![0].length;
  const rest = decimals.slice(zeros);
  const tail = [...Array(zeros).fill('cero'), ...(rest ? [numberToWords(Number(rest))] : [])];
  return `${whole} coma ${tail.join(' ')}`;
}
