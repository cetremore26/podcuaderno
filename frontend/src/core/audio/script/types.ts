/** A concept as the voice needs it: its stable id (ADR-0015), title and the two texts (HU-12). */
export interface ConceptForSpeech {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly spokenText: string | null;
}

export interface TopicForSpeech {
  readonly id: string;
  readonly title: string;
  readonly concepts: readonly ConceptForSpeech[];
}

/** The saved notebook whose speech is generated, topics and concepts in order. */
export interface NotebookForSpeech {
  readonly id: string;
  readonly title: string;
  readonly topics: readonly TopicForSpeech[];
}

/** A piece of a segment: a text the voice reads, or a silence in seconds. */
export type SpeechPart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'silence'; readonly seconds: number };

interface SegmentBase {
  readonly topicId: string;
  readonly title: string;
  readonly parts: readonly SpeechPart[];
  /** Characters the voice reads, to estimate the time left. */
  readonly characters: number;
}

/** The announcement of a topic («Tema: …») or a concept with its title and its text to listen to. */
export type SpeechSegment =
  | (SegmentBase & { readonly kind: 'topic' })
  | (SegmentBase & { readonly kind: 'concept'; readonly conceptId: string });

/** A concept left out of the audio because it has nothing to listen to. */
export interface SkippedConcept {
  readonly topicId: string;
  readonly conceptId: string;
  readonly title: string;
}

/** The speech script of a notebook: the segments the voice generates, in order (ADR-0021). */
export interface SpeechScript {
  readonly notebookId: string;
  readonly segments: readonly SpeechSegment[];
  readonly skipped: readonly SkippedConcept[];
}

/** What an engine sends to its model for one text: pure, so keys need no model (ADR-0021). */
export type PreparedText = readonly string[];
