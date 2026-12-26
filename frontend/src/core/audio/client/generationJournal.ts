import type { SegmentKey } from '@/core/audio/script/segmentKey';

/** What a generation was doing when the page last saw it (ADR-0021 §12). */
export interface JournalEntry {
  /** `left`: the user went to another page of the app, which pauses without asking. */
  readonly state: 'running' | 'paused' | 'left';
  readonly voice: string;
  readonly speed: number;
  /** The segment being generated, or null before the first one. */
  readonly segment: SegmentKey | null;
  /** Times in a row the tab closed while generating that segment. */
  readonly interruptions: number;
}

/** What to do when the audio page opens. */
export type ResumeDecision =
  | { readonly kind: 'none' }
  | { readonly kind: 'paused' }
  | { readonly kind: 'resume' }
  /** Two closes in a row on the same segment: probably out of memory; do not loop (R-15). */
  | { readonly kind: 'stuck'; readonly segment: SegmentKey | null };

/** Closes in a row on one segment before the generation stops resuming by itself. */
export const MAX_INTERRUPTIONS = 2;

export function journalKey(subject: string, notebookId: string): string {
  return `podcuaderno:speech:${subject}:${notebookId}`;
}

function isEntry(value: unknown): value is JournalEntry {
  const entry = value as JournalEntry | null;
  return (
    typeof entry === 'object' &&
    entry !== null &&
    (entry.state === 'running' || entry.state === 'paused' || entry.state === 'left') &&
    typeof entry.voice === 'string' &&
    typeof entry.speed === 'number' &&
    (entry.segment === null || typeof entry.segment === 'string') &&
    typeof entry.interruptions === 'number'
  );
}

/**
 * The generation journal of one notebook in `localStorage`. What is generated is already in OPFS;
 * the journal only tells «I paused» from «the tab was closed», so a closed tab resumes by itself and
 * a tab that keeps closing on the same segment does not.
 */
export class GenerationJournal {
  private readonly key: string;
  private readonly storage: Storage;

  constructor(subject: string, notebookId: string, storage: Storage = localStorage) {
    this.key = journalKey(subject, notebookId);
    this.storage = storage;
  }

  read(): JournalEntry | null {
    try {
      const value: unknown = JSON.parse(this.storage.getItem(this.key) ?? 'null');
      return isEntry(value) ? value : null;
    } catch {
      return null;
    }
  }

  /** On opening the page: a journal left «running» means the tab closed in the middle. */
  recover(): ResumeDecision {
    const entry = this.read();
    if (!entry) return { kind: 'none' };
    if (entry.state === 'left') return { kind: 'resume' };
    if (entry.state === 'paused') {
      return entry.interruptions >= MAX_INTERRUPTIONS
        ? { kind: 'stuck', segment: entry.segment }
        : { kind: 'paused' };
    }
    const interruptions = entry.interruptions + 1;
    if (interruptions >= MAX_INTERRUPTIONS) {
      this.write({ ...entry, state: 'paused', interruptions });
      return { kind: 'stuck', segment: entry.segment };
    }
    this.write({ ...entry, interruptions });
    return { kind: 'resume' };
  }

  started(voice: string, speed: number): void {
    const entry = this.read();
    this.write({
      state: 'running',
      voice,
      speed,
      segment: entry?.segment ?? null,
      interruptions: entry?.interruptions ?? 0,
    });
  }

  segmentStarted(segment: SegmentKey): void {
    const entry = this.read();
    if (!entry || entry.segment === segment) return;
    this.write({ ...entry, segment, interruptions: 0 });
  }

  /** The user paused, or the generation stopped with an error: wait for «Seguir generando». */
  paused(): void {
    const entry = this.read();
    if (entry) this.write({ ...entry, state: 'paused', interruptions: 0 });
  }

  /** Leaving the page pauses the generation; coming back resumes it, and it is not a close. */
  left(): void {
    const entry = this.read();
    if (entry?.state === 'running') this.write({ ...entry, state: 'left' });
  }

  finished(): void {
    this.storage.removeItem(this.key);
  }

  private write(entry: JournalEntry): void {
    this.storage.setItem(this.key, JSON.stringify(entry));
  }
}
