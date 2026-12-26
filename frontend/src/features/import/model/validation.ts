import { formatBytes } from './formatBytes';
import { formatCount } from './formatCount';
import {
  ACCEPTED_EXTENSIONS,
  CONVERTIBLE_EXTENSIONS,
  MAX_CHARACTERS,
  MAX_FILE_BYTES,
  WORD_EXTENSION,
} from './limits';

export const UNSUPPORTED_FILE_MESSAGE = 'Por ahora solo puedes subir archivos .txt, .md o .docx.';

function hasAcceptedExtension(fileName: string): boolean {
  const name = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension));
}

/** True for a Word file (.docx), whose errors and preview speak of Word styles (sketches B32 and B33). */
export function isWordFile(fileName: string): boolean {
  return fileName.toLowerCase().endsWith(WORD_EXTENSION);
}

function convertibleProblem(fileName: string): string | null {
  const name = fileName.toLowerCase();
  const extension = Object.keys(CONVERTIBLE_EXTENSIONS).find((candidate) =>
    name.endsWith(candidate),
  );
  return extension ? `«${fileName}» ${CONVERTIBLE_EXTENSIONS[extension]}` : null;
}

/** Why the chosen file cannot be imported (sketches B12 and B32), or null when it can be sent. */
export function fileProblem(file: File | undefined): string | null {
  if (!file) {
    return 'Elige un archivo para continuar.';
  }
  if (!hasAcceptedExtension(file.name)) {
    return convertibleProblem(file.name) ?? UNSUPPORTED_FILE_MESSAGE;
  }
  if (file.size === 0) {
    return 'El archivo está vacío.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return `El archivo pesa ${formatBytes(file.size)}. El límite es ${formatBytes(MAX_FILE_BYTES)}.`;
  }
  return null;
}

/** Why the pasted notes cannot be imported (sketch B11), or null when they can be sent. */
export function textProblem(text: string): string | null {
  if (text.trim() === '') {
    return 'Pega tus apuntes para continuar.';
  }
  if (text.length > MAX_CHARACTERS) {
    return `Tus apuntes tienen ${formatCount(text.length)} caracteres y el límite es ${formatCount(MAX_CHARACTERS)}. Divídelos en dos cuadernos.`;
  }
  return null;
}
