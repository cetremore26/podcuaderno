// Same limits as the backend NotebookLimits and Title and as features/import/model/limits.ts (RNF-11, ADR-0013,
// ADR-0015): modules do not share code, so the values are repeated on purpose.
export const MAX_TOPICS = 500;
export const MAX_CONCEPTS = 5_000;
/** Both for the sum of the texts and for the sum of what is listened to, in UTF-16 code units. */
export const MAX_CHARACTERS = 200_000;
export const MAX_TITLE_LENGTH = 150;

// The titles of ADR-0013 for parts without a title.
export const UNTITLED_TOPIC = 'Tema sin título';
export const UNTITLED_CONCEPT = 'Concepto sin título';
