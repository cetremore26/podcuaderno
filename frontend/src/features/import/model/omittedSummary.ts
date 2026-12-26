import type { OmittedElement } from './types';

const NAMES: Readonly<Record<OmittedElement['kind'], readonly [string, string]>> = {
  CODE_BLOCK: ['bloque de código', 'bloques de código'],
  IMAGE: ['imagen', 'imágenes'],
  TABLE: ['tabla', 'tablas'],
  HTML: ['fragmento de HTML', 'fragmentos de HTML'],
  TEXT_BOX: ['cuadro de texto', 'cuadros de texto'],
  EQUATION: ['fórmula', 'fórmulas'],
  FOOTNOTE: ['nota al pie', 'notas al pie'],
  TABLE_OF_CONTENTS: ['índice', 'índices'],
};

const TABLE_ADVICE = ' Si una tabla tiene algo importante, escríbelo en el editor.';

const list = new Intl.ListFormat('es', { type: 'conjunction' });

/**
 * "No incluimos 2 bloques de código y 1 imagen porque no se pueden escuchar.", or null when nothing was left
 * out (sketches B13 and B33). When a table was left out, it suggests writing what matters in the editor.
 */
export function omittedSummary(omitted: readonly OmittedElement[]): string | null {
  const present = omitted.filter((element) => element.count > 0);
  if (present.length === 0) {
    return null;
  }
  const parts = present.map(({ kind, count }) => {
    const names = NAMES[kind] ?? ['elemento', 'elementos'];
    return `${count} ${names[count === 1 ? 0 : 1]}`;
  });
  const total = present.reduce((sum, element) => sum + element.count, 0);
  const advice = present.some((element) => element.kind === 'TABLE') ? TABLE_ADVICE : '';
  return `No incluimos ${list.format(parts)} porque no se ${total === 1 ? 'puede' : 'pueden'} escuchar.${advice}`;
}
