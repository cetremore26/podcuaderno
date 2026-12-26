/** The two texts of a concept that decide what its audio reads (HU-12). */
export interface ListenableConcept {
  readonly text: string;
  readonly spokenText: string | null;
}

/** The text to listen to without surrounding spaces, or null when there is none (a blank one counts as none). */
export function normalizeSpokenText(spokenText: string | null): string | null {
  const trimmed = spokenText?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

/**
 * What the audio reads: the text to listen to when there is one; otherwise the text (HU-12). The
 * editor counts characters with it and the voice reads it, so both always agree.
 */
export function textToListen(concept: ListenableConcept): string {
  return normalizeSpokenText(concept.spokenText) ?? concept.text;
}
