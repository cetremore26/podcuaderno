import { formatCount } from './formatCount';
import { MAX_CHARACTERS } from './limits';
import type { OutlineSize } from './validation';

function count(value: number, singular: string, plural: string): string {
  return `${formatCount(value)} ${value === 1 ? singular : plural}`;
}

/** "3 temas · 5 conceptos · 214 de 200.000 caracteres" (sketch B22). */
export function formatEditorSummary(size: OutlineSize): string {
  return [
    count(size.topics, 'tema', 'temas'),
    count(size.concepts, 'concepto', 'conceptos'),
    `${formatCount(size.textCharacters)} de ${formatCount(MAX_CHARACTERS)} caracteres`,
  ].join(' · ');
}

/** "1 carácter", "1.834 caracteres": the counter under the text of a concept. */
export function formatCharacters(characters: number): string {
  return count(characters, 'carácter', 'caracteres');
}

/** Body of "¿Eliminar «tema»?" (sketch B28). */
export function deleteTopicMessage(conceptCount: number): string {
  if (conceptCount === 0) {
    return 'No tiene conceptos. No se puede deshacer.';
  }
  return conceptCount === 1
    ? 'Se borra su concepto con su texto. No se puede deshacer.'
    : `Se borran sus ${formatCount(conceptCount)} conceptos con su texto. No se puede deshacer.`;
}
