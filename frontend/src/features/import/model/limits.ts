// Same limits as the backend ImportLimits and NotebookLimits (RNF-11, ADR-0013).
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_CHARACTERS = 200_000;
export const MAX_CONCEPTS = 5_000;
export const ACCEPTED_EXTENSIONS = ['.txt', '.md', '.markdown', '.docx'] as const;

/** Word files the server reads (ADR-0020); the format is known by the extension, never by the MIME type. */
export const WORD_EXTENSION = '.docx';

/** Older or other word processor formats: the student can save them again as .docx (sketch B32). */
export const CONVERTIBLE_EXTENSIONS: Readonly<Record<string, string>> = {
  '.doc': 'es un Word antiguo. Ábrelo en Word y guárdalo como .docx.',
  '.odt': 'no es un Word. Guárdalo como .docx desde LibreOffice.',
};
