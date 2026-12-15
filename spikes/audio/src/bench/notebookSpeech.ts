import { concat, silence } from '../audio/pcm';
import type { Notebook } from '../corpus/notebook';
import type { AudioClip, VoiceEngine, VoiceOptions } from '../ports/VoiceEngine';

/** Silence between a concept's title and its text (plan §1.1, unit of synthesis). */
export const TITLE_PAUSE_SECONDS = 0.6;

/** One chapter of the audiobook: a topic announcement or a concept (title, pause and text). */
export interface SpeechSegment {
  readonly kind: 'topic' | 'concept';
  /** "1. Historia de Colombia" or "1.2 La Patria Boba". */
  readonly chapterTitle: string;
  readonly clip: AudioClip;
  /** Seconds spent phonemizing and inferring this segment. */
  readonly workSeconds: number;
  /** Characters of concept text (0 for topics): what RNF-11 counts. */
  readonly characters: number;
  readonly index: number;
}

/** Spoken form of a topic chapter: "Tema 1. Historia de Colombia." */
export function topicAnnouncement(number: number, title: string): string {
  return `Tema ${number}. ${title}.`;
}

/**
 * Reads a notebook in order: each topic is announced, then each concept is read as its title, a
 * pause and its text. Yields one segment at a time so that only one concept of PCM is alive.
 */
export async function* speakNotebook(
  engine: VoiceEngine,
  notebook: Notebook,
  options: VoiceOptions & { signal?: AbortSignal } = {},
): AsyncGenerator<SpeechSegment> {
  let index = 0;
  for (const [topicIndex, topic] of notebook.topics.entries()) {
    options.signal?.throwIfAborted();
    const number = topicIndex + 1;
    let started = performance.now();
    const announcement = await engine.synthesize(topicAnnouncement(number, topic.title), options);
    yield {
      kind: 'topic',
      chapterTitle: `${number}. ${topic.title}`,
      clip: announcement,
      workSeconds: (performance.now() - started) / 1000,
      characters: 0,
      index: index++,
    };
    for (const [conceptIndex, concept] of topic.concepts.entries()) {
      options.signal?.throwIfAborted();
      started = performance.now();
      const title = await engine.synthesize(`${concept.title}.`, options);
      const text = await engine.synthesize(concept.text, options);
      const rate = text.sampleRate;
      yield {
        kind: 'concept',
        chapterTitle: `${number}.${conceptIndex + 1} ${concept.title}`,
        clip: {
          samples: concat([title.samples, silence(TITLE_PAUSE_SECONDS, rate), text.samples]),
          sampleRate: rate,
        },
        workSeconds: (performance.now() - started) / 1000,
        characters: concept.text.length,
        index: index++,
      };
    }
  }
}
