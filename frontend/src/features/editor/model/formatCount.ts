// Colombian Spanish groups thousands with a dot: 200.000 (ADR-0013).
const numberFormat = new Intl.NumberFormat('es-CO');

/** "1.834", "200.000". */
export function formatCount(value: number): string {
  return numberFormat.format(value);
}
