import { formatBytes } from './formatBytes';
import { formatCount } from './formatCount';
import { ACCEPTED_EXTENSIONS, MAX_CHARACTERS, MAX_FILE_BYTES } from './limits';

function hasAcceptedExtension(fileName: string): boolean {
  const name = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension));
}

/** Why the chosen file cannot be imported (sketch B12), or null when it can be sent. */
export function fileProblem(file: File | undefined): string | null {
  if (!file) {
    return 'Elige un archivo para continuar.';
  }
  if (!hasAcceptedExtension(file.name)) {
    return 'Por ahora solo puedes subir archivos .txt o .md.';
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
