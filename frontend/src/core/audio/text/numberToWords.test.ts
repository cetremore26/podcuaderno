import { describe, expect, it } from 'vitest';
import { decimalToWords, numberToWords } from './numberToWords';

describe('numberToWords', () => {
  it('leaves negative, fractional and too large numbers as digits', () => {
    expect(numberToWords(-1)).toBe('-1');
    expect(numberToWords(1.5)).toBe('1.5');
    expect(numberToWords(1e12)).toBe('1000000000000');
  });

  it('reads round thousands and millions without a trailing zero', () => {
    expect(numberToWords(1000)).toBe('mil');
    expect(numberToWords(3_000_000)).toBe('tres millones');
    expect(numberToWords(999_999_999_999)).toBe(
      'novecientos noventa y nueve mil novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve',
    );
  });
});

describe('decimalToWords', () => {
  it('reads the leading zeros of the decimals one by one', () => {
    expect(decimalToWords('3', '5')).toBe('tres coma cinco');
    expect(decimalToWords('0', '05')).toBe('cero coma cero cinco');
    expect(decimalToWords('2', '00')).toBe('dos coma cero cero');
  });
});

describe('decimalToWords with long decimals', () => {
  it('reads more than two decimals digit by digit', () => {
    expect(decimalToWords('3', '1416')).toBe('tres coma uno cuatro uno seis');
    expect(decimalToWords('0', '005')).toBe('cero coma cero cero cinco');
  });
});
