import type { KeyValueStore } from '../bench/storage';
import type { ListeningSession, SampleRef } from './session';

/** Samples live in their own OPFS folder, apart from the audiobooks («Borrar archivos temporales»). */
export const LISTENING_DIRECTORY = 'spike-audio-escucha';
const KEY = 'spike-audio.listening';
const SELECTION_KEY = 'spike-audio.listening.voices';

/** The voice label of the optional high anchor: the evaluator's own recording (plan §5.4). */
export const ANCHOR_VOICE = 'ancla (grabación propia)';

export interface ListeningState {
  readonly samples: SampleRef[];
  readonly sessions: ListeningSession[];
}

/** The code → voice map and the sessions, in `localStorage` (they never leave the device). */
export class ListeningStore {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  load(): ListeningState {
    try {
      const parsed = JSON.parse(this.store.getItem(KEY) ?? '') as ListeningState;
      return { samples: parsed.samples ?? [], sessions: parsed.sessions ?? [] };
    } catch {
      return { samples: [], sessions: [] };
    }
  }

  save(state: ListeningState): void {
    this.store.setItem(KEY, JSON.stringify(state));
  }

  /** The voices last marked in «Preparar muestras», or `null` if none was ever saved. */
  loadSelection(): string[] | null {
    try {
      const parsed: unknown = JSON.parse(this.store.getItem(SELECTION_KEY) ?? '');
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : null;
    } catch {
      return null;
    }
  }

  saveSelection(voices: readonly string[]): void {
    this.store.setItem(SELECTION_KEY, JSON.stringify(voices));
  }

  saveSession(session: ListeningSession): void {
    const state = this.load();
    const others = state.sessions.filter((existing) => existing.label !== session.label);
    this.save({ ...state, sessions: [...others, session] });
  }
}

async function directory(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(LISTENING_DIRECTORY, { create: true });
}

export async function writeSample(code: string, data: BlobPart, type: string): Promise<void> {
  const handle = await (await directory()).getFileHandle(code, { create: true });
  const writable = await handle.createWritable();
  await writable.write(new Blob([data], { type }));
  await writable.close();
}

/** A `blob:` URL to play a sample in an `<audio>` element (revoke it when done). */
export async function sampleUrl(code: string, mime = 'audio/wav'): Promise<string> {
  const file = await (await (await directory()).getFileHandle(code)).getFile();
  return URL.createObjectURL(new Blob([file], { type: mime }));
}

export async function removeSample(code: string): Promise<void> {
  await (await directory()).removeEntry(code).catch(() => undefined);
}
