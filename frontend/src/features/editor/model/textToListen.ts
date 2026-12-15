import type { EditableConcept } from './types';

/** The text to listen to without surrounding spaces, or null when there is none (a blank one counts as none). */
export function normalizeSpokenText(spokenText: string | null): string | null {
  const trimmed = spokenText?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

/** What the audio reads: the text to listen to when there is one; otherwise the text (HU-12). */
export function textToListen(concept: Pick<EditableConcept, 'text' | 'spokenText'>): string {
  return normalizeSpokenText(concept.spokenText) ?? concept.text;
}
