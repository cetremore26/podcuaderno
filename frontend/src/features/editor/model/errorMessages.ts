import { isProblem, ProblemType } from '@/core/http/problems';
import { formatCount } from './formatCount';
import { MAX_CHARACTERS, MAX_CONCEPTS, MAX_TOPICS } from './limits';
import type { OutlineProblem } from './validation';

export const NOTEBOOK_GONE_MESSAGE = 'Ese cuaderno ya no existe.';

export function isNotebookGone(error: unknown): boolean {
  return isProblem(error, ProblemType.notFound);
}

const TOO_LONG = `Este cuaderno superó el límite de ${formatCount(MAX_CHARACTERS)} caracteres. Borra texto para poder guardar.`;
const TOO_MANY_CONCEPTS = `Este cuaderno superó el límite de ${formatCount(MAX_CONCEPTS)} conceptos. Borra conceptos para poder guardar.`;
const TOO_MANY_TOPICS = `Este cuaderno superó el límite de ${formatCount(MAX_TOPICS)} temas. Borra temas para poder guardar.`;
const FIX_THE_ERROR = 'Corrige el error marcado para guardar.';

/** Why the outline is not being saved (sketch B27). */
export function invalidOutlineMessage(problem: OutlineProblem | undefined): string {
  switch (problem) {
    case 'too-long':
      return TOO_LONG;
    case 'too-many-concepts':
      return TOO_MANY_CONCEPTS;
    case 'too-many-topics':
      return TOO_MANY_TOPICS;
    default:
      return FIX_THE_ERROR;
  }
}

/** Why the server refused the outline (422 business rules or a 400). */
export function rejectedOutlineMessage(code: string | undefined): string {
  switch (code) {
    case 'notebook-too-long':
      return TOO_LONG;
    case 'too-many-concepts':
      return TOO_MANY_CONCEPTS;
    case 'invalid-title':
      return FIX_THE_ERROR;
    default:
      return 'No pudimos guardar tus cambios. Recarga la página e inténtalo de nuevo.';
  }
}
