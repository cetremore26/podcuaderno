import type { OmittedElement } from './types';

const NAMES: Readonly<Record<OmittedElement['kind'], readonly [string, string]>> = {
  CODE_BLOCK: ['bloque de código', 'bloques de código'],
  IMAGE: ['imagen', 'imágenes'],
  TABLE: ['tabla', 'tablas'],
  HTML: ['fragmento de HTML', 'fragmentos de HTML'],
};

const list = new Intl.ListFormat('es', { type: 'conjunction' });

/**
 * "No incluimos 2 bloques de código y 1 imagen porque no se pueden escuchar.", or null when nothing was left
 * out (sketch B13).
 */
export function omittedSummary(omitted: readonly OmittedElement[]): string | null {
  const present = omitted.filter((element) => element.count > 0);
  if (present.length === 0) {
    return null;
  }
  const parts = present.map(({ kind, count }) => `${count} ${NAMES[kind][count === 1 ? 0 : 1]}`);
  const total = present.reduce((sum, element) => sum + element.count, 0);
  return `No incluimos ${list.format(parts)} porque no se ${total === 1 ? 'puede' : 'pueden'} escuchar.`;
}
