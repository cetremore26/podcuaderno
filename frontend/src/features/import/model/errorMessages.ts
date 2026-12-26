import { ApiError } from '@/core/http/apiError';
import { isProblem, ProblemType } from '@/core/http/problems';
import { formatCount } from './formatCount';
import { MAX_CHARACTERS, MAX_CONCEPTS } from './limits';
import { UNSUPPORTED_FILE_MESSAGE } from './validation';

const NETWORK_ERROR_MESSAGE = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
const HTTP_PAYLOAD_TOO_LARGE = 413;
const HTTP_TOO_MANY_REQUESTS = 429;

/** Messages of the business rules of an import (sketch B12), by the code of the 422. */
const MESSAGES_BY_CODE: Readonly<Record<string, string>> = {
  'unsupported-file-type': UNSUPPORTED_FILE_MESSAGE,
  'unreadable-file':
    'No pudimos leer el archivo. Guárdalo como texto (UTF-8) y vuelve a intentarlo.',
  'empty-document': 'No encontramos texto en tus apuntes.',
  'text-too-long': `Tus apuntes superan el límite de ${formatCount(MAX_CHARACTERS)} caracteres. Divídelos en dos cuadernos.`,
  'too-many-concepts': `Tus apuntes se dividen en más de ${formatCount(MAX_CONCEPTS)} conceptos. Agrega títulos con # y ## o divídelos en varios cuadernos.`,
};

/** Why the notes could not be read. nginx answers 413 and 429 without problem details, so the status decides. */
export function importErrorMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return NETWORK_ERROR_MESSAGE;
  }
  if (error instanceof ApiError && error.problem.status === HTTP_PAYLOAD_TOO_LARGE) {
    return 'El archivo pesa más de 5 MB.';
  }
  if (error instanceof ApiError && error.problem.status === HTTP_TOO_MANY_REQUESTS) {
    return 'Hiciste muchas importaciones seguidas. Espera un minuto y vuelve a intentarlo.';
  }
  if (isProblem(error, ProblemType.businessRule) && error.problem.code) {
    const message = MESSAGES_BY_CODE[error.problem.code];
    if (message) {
      return message;
    }
  }
  return 'No pudimos leer tus apuntes. Inténtalo de nuevo en unos minutos.';
}

/** Why the imported notebook could not be saved (sketch B15): the notebook limits or a generic failure. */
export function saveImportErrorMessage(error: unknown): string {
  if (isProblem(error, ProblemType.businessRule, 'notebook-too-long')) {
    return MESSAGES_BY_CODE['text-too-long'];
  }
  if (isProblem(error, ProblemType.businessRule, 'too-many-concepts')) {
    return MESSAGES_BY_CODE['too-many-concepts'];
  }
  return 'No pudimos guardar el cuaderno. Inténtalo de nuevo en unos minutos.';
}
