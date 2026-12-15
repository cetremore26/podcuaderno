export type Cell = string | number | boolean | null | undefined;
export type Row = Readonly<Record<string, Cell>>;

/** Formats a cell for a Markdown table: no pipes or line breaks, short numbers, "n/d" when empty. */
export function formatCell(value: Cell): string {
  if (value === null || value === undefined || value === '') return 'n/d';
  if (typeof value === 'boolean') return value ? 'sí' : 'no';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'n/d';
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
  }
  return value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
}

/** A GitHub-flavoured Markdown table with the given columns, in order. */
export function toMarkdownTable(columns: readonly string[], rows: readonly Row[]): string {
  const header = `| ${columns.map(formatCell).join(' | ')} |`;
  const rule = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(
    (row) => `| ${columns.map((column) => formatCell(row[column])).join(' | ')} |`,
  );
  return [header, rule, ...body].join('\n');
}
