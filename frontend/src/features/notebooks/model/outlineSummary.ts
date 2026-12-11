// Colombian Spanish groups thousands with a dot: 200.000 (ADR-0013).
const numberFormat = new Intl.NumberFormat('es-CO');

function count(value: number, singular: string, plural: string): string {
  return `${numberFormat.format(value)} ${value === 1 ? singular : plural}`;
}

/** "3 temas · 5 conceptos · 214 caracteres", with the singular when the count is one. */
export function formatOutlineSummary(
  topicCount: number,
  conceptCount: number,
  characterCount: number,
): string {
  return [
    count(topicCount, 'tema', 'temas'),
    count(conceptCount, 'concepto', 'conceptos'),
    count(characterCount, 'carácter', 'caracteres'),
  ].join(' · ');
}
