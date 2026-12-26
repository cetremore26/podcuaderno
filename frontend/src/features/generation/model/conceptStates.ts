import type { SegmentKey } from '@/core/audio/script/segmentKey';
import type { NotebookForSpeech } from '@/core/audio/script/types';
import type { PlannedSegment } from '@/core/audio/services/GenerateNotebookSpeech';

export type ConceptAudioState = 'ready' | 'pending' | 'skipped';

export interface ConceptAudio {
  readonly id: string;
  readonly title: string;
  readonly state: ConceptAudioState;
  /** Key of its segment; null when it has nothing to listen to. */
  readonly key: SegmentKey | null;
}

export interface TopicAudio {
  readonly id: string;
  readonly title: string;
  readonly concepts: readonly ConceptAudio[];
}

export interface AudioSummary {
  readonly topics: readonly TopicAudio[];
  /** Concepts with something to listen to, and how many of them are generated. */
  readonly concepts: number;
  readonly readyConcepts: number;
  readonly skippedConcepts: number;
  /** Prepared characters of the script, and of what is already generated. */
  readonly characters: number;
  readonly readyCharacters: number;
}

/** The state of the audio of each concept, in the order of the notebook (B38). */
export function summarizeAudio(
  notebook: NotebookForSpeech,
  plan: readonly PlannedSegment[],
  stored: ReadonlySet<SegmentKey>,
): AudioSummary {
  const keyOf = new Map<string, SegmentKey>();
  for (const item of plan) {
    if (item.segment.kind === 'concept') keyOf.set(item.segment.conceptId, item.key);
  }
  let concepts = 0;
  let readyConcepts = 0;
  let skippedConcepts = 0;
  const topics = notebook.topics.map((topic) => ({
    id: topic.id,
    title: topic.title,
    concepts: topic.concepts.map((concept): ConceptAudio => {
      const key = keyOf.get(concept.id) ?? null;
      let state: ConceptAudioState = 'skipped';
      if (key === null) {
        skippedConcepts++;
      } else {
        concepts++;
        state = stored.has(key) ? 'ready' : 'pending';
        if (state === 'ready') readyConcepts++;
      }
      return { id: concept.id, title: concept.title, state, key };
    }),
  }));
  return {
    topics,
    concepts,
    readyConcepts,
    skippedConcepts,
    characters: plan.reduce((total, item) => total + item.characters, 0),
    readyCharacters: plan.reduce(
      (total, item) => total + (stored.has(item.key) ? item.characters : 0),
      0,
    ),
  };
}

/** Whole percent of what is generated. */
export function readyPercent(summary: AudioSummary): number {
  return summary.characters === 0
    ? 0
    : Math.floor((summary.readyCharacters / summary.characters) * 100);
}
