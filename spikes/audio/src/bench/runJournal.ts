import type { KeyValueStore } from './storage';

/** What was running when the page went away: if iOS kills the tab for memory, the record survives. */
export interface RunRecord {
  readonly label: string;
  readonly startedAt: string;
  readonly total: number;
  readonly done: number;
  readonly detail: string;
}

const KEY = 'spike-audio.run-in-progress';

/**
 * Marks a run as in progress and updates it step by step. A record still present when the page
 * loads again means the previous run never reached `finish` (crash, reload or the tab was closed).
 */
export class RunJournal {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  start(label: string, total: number, now = new Date()): void {
    this.write({ label, startedAt: now.toISOString(), total, done: 0, detail: '' });
  }

  step(done: number, detail: string): void {
    const current = this.current();
    if (current) this.write({ ...current, done, detail });
  }

  finish(): void {
    this.store.removeItem(KEY);
  }

  /** Returns the interrupted run, if any, and forgets it. Call it once when the page loads. */
  takeInterrupted(): RunRecord | null {
    const record = this.current();
    this.store.removeItem(KEY);
    return record;
  }

  private current(): RunRecord | null {
    const raw = this.store.getItem(KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as RunRecord;
    } catch {
      return null;
    }
  }

  private write(record: RunRecord): void {
    this.store.setItem(KEY, JSON.stringify(record));
  }
}

export function describeInterruption(record: RunRecord): string {
  const where = record.detail ? ` (${record.detail})` : '';
  return `La ejecución anterior «${record.label}» se interrumpió en el paso ${record.done} de ${record.total}${where}. Empezó el ${record.startedAt}. Si no la cancelaste, probablemente el navegador cerró la pestaña por falta de memoria.`;
}
