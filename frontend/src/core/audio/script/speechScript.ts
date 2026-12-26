import { textToListen } from './textToListen';
import type {
  NotebookForSpeech,
  SkippedConcept,
  SpeechPart,
  SpeechScript,
  SpeechSegment,
} from './types';

/** Silence between the title of a concept and its text, in seconds (ADR-0021). */
export const TITLE_PAUSE_SECONDS = 0.6;

/** A title read as a sentence: it gets a final period unless it already ends one. */
function sentence(title: string): string {
  const trimmed = title.trim();
  return /[.!?…:;]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** The parts of a segment with the characters the voice reads in them. */
function spoken(parts: SpeechPart[]): Pick<SpeechSegment, 'parts' | 'characters'> {
  const characters = parts.reduce(
    (total, part) => total + (part.kind === 'text' ? part.text.length : 0),
    0,
  );
  return { parts, characters };
}

/**
 * The speech script of a notebook (ADR-0021): for each topic with something to listen to, the
 * announcement «Tema: {título}.» without a number, so reordering topics regenerates nothing; for
 * each concept with something to listen to, its title, a short silence and its text to listen to.
 * Concepts with nothing to listen to are skipped and listed.
 */
export function buildSpeechScript(notebook: NotebookForSpeech): SpeechScript {
  const segments: SpeechSegment[] = [];
  const skipped: SkippedConcept[] = [];
  for (const topic of notebook.topics) {
    const concepts: SpeechSegment[] = [];
    for (const concept of topic.concepts) {
      const text = textToListen(concept).trim();
      if (text === '') {
        skipped.push({ topicId: topic.id, conceptId: concept.id, title: concept.title });
        continue;
      }
      concepts.push({
        kind: 'concept',
        topicId: topic.id,
        conceptId: concept.id,
        title: concept.title,
        ...spoken([
          { kind: 'text', text: sentence(concept.title) },
          { kind: 'silence', seconds: TITLE_PAUSE_SECONDS },
          { kind: 'text', text },
        ]),
      });
    }
    if (concepts.length === 0) continue;
    segments.push(
      {
        kind: 'topic',
        topicId: topic.id,
        title: topic.title,
        ...spoken([{ kind: 'text', text: `Tema: ${sentence(topic.title)}` }]),
      },
      ...concepts,
    );
  }
  return { notebookId: notebook.id, segments, skipped };
}
