import { describe, expect, it } from 'vitest';
import { formatCell, toMarkdownTable } from './resultsTable';

describe('toMarkdownTable', () => {
  it('writes the header, the rule and one line per row', () => {
    const table = toMarkdownTable(['voz', 'RTF'], [{ voz: 'davefx', RTF: 0.12345 }]);
    expect(table).toBe('| voz | RTF |\n| --- | --- |\n| davefx | 0.123 |');
  });

  it('escapes pipes and line breaks and marks empty cells', () => {
    expect(formatCell('a|b\nc')).toBe('a\\|b c');
    expect(formatCell(null)).toBe('n/d');
    expect(formatCell(undefined)).toBe('n/d');
    expect(formatCell('')).toBe('n/d');
    expect(formatCell(Number.NaN)).toBe('n/d');
    expect(formatCell(true)).toBe('sí');
    expect(formatCell(false)).toBe('no');
    expect(formatCell(42)).toBe('42');
  });

  it('fills missing columns with n/d', () => {
    expect(toMarkdownTable(['a', 'b'], [{ a: 1 }])).toContain('| 1 | n/d |');
  });
});
