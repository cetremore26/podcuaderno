import type { Row } from './resultsTable';
import type { KeyValueStore } from './storage';

/** The kinds of result the page records; each one is a table in "Resultados". */
export type ResultKind = 'capacidades' | 'voz' | 'm4b' | 'escucha';

export interface StoredResult {
  readonly kind: ResultKind;
  readonly row: Row;
}

const KEY = 'spike-audio.results';

/** The history of results of this device, kept in `localStorage` (nothing leaves the device). */
export class ResultsStore {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  add(kind: ResultKind, row: Row): void {
    this.store.setItem(KEY, JSON.stringify([...this.all(), { kind, row }]));
  }

  list(kind: ResultKind): Row[] {
    return this.all()
      .filter((result) => result.kind === kind)
      .map((result) => result.row);
  }

  clear(): void {
    this.store.removeItem(KEY);
  }

  private all(): StoredResult[] {
    try {
      const parsed: unknown = JSON.parse(this.store.getItem(KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as StoredResult[]) : [];
    } catch {
      return [];
    }
  }
}
