// Same limits as the backend ImportLimits and NotebookLimits (RNF-11, ADR-0013).
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_CHARACTERS = 200_000;
export const MAX_CONCEPTS = 5_000;
export const ACCEPTED_EXTENSIONS = ['.txt', '.md', '.markdown'] as const;
