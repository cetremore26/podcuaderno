/**
 * Unsaved notebook changes kept on this device until the server confirms them (ADR-0015): the last snapshot and
 * the version it started from. Never the access token (ADR-0011).
 */
export interface StoredDraft {
  /** Version of the notebook the snapshot was edited from. */
  readonly baseVersion: number;
  /** The snapshot; the editor checks its shape before using it. */
  readonly topics: unknown;
  /** Epoch milliseconds of the last write. */
  readonly savedAt: number;
}

/** Where the drafts live, one per user (`sub` of the token) and notebook. */
export interface DraftStore {
  load(subject: string, notebookId: string): StoredDraft | null;
  /** False when the browser refuses to store it (quota exceeded or storage disabled). */
  save(subject: string, notebookId: string, draft: StoredDraft): boolean;
  remove(subject: string, notebookId: string): void;
  /** Drops every draft of that user (on log out and when the account is deleted). */
  removeAllOf(subject: string): void;
  hasAnyOf(subject: string): boolean;
}

const PREFIX = 'podcuaderno:draft:';

function keyOf(subject: string, notebookId: string): string {
  return `${PREFIX}${subject}:${notebookId}`;
}

function isStoredDraft(value: unknown): value is StoredDraft {
  return (
    typeof value === 'object' &&
    value !== null &&
    'baseVersion' in value &&
    typeof value.baseVersion === 'number' &&
    'topics' in value &&
    'savedAt' in value &&
    typeof value.savedAt === 'number'
  );
}

/** A {@link DraftStore} over Web Storage (localStorage in the app, an in-memory one in the tests). */
export function createDraftStore(storage: Storage): DraftStore {
  function keysOf(subject: string): string[] {
    const prefix = keyOf(subject, '');
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) {
        keys.push(key);
      }
    }
    return keys;
  }

  return {
    load(subject, notebookId) {
      try {
        const value: unknown = JSON.parse(storage.getItem(keyOf(subject, notebookId)) ?? 'null');
        return isStoredDraft(value) ? value : null;
      } catch {
        return null;
      }
    },
    save(subject, notebookId, draft) {
      try {
        storage.setItem(keyOf(subject, notebookId), JSON.stringify(draft));
        return true;
      } catch {
        return false;
      }
    },
    remove(subject, notebookId) {
      storage.removeItem(keyOf(subject, notebookId));
    },
    removeAllOf(subject) {
      keysOf(subject).forEach((key) => storage.removeItem(key));
    },
    hasAnyOf(subject) {
      return keysOf(subject).length > 0;
    },
  };
}

/** Stores nothing: used when the browser has no Web Storage (for example, it is disabled). */
const noDrafts: DraftStore = {
  load: () => null,
  save: () => false,
  remove: () => undefined,
  removeAllOf: () => undefined,
  hasAnyOf: () => false,
};

/** The drafts of this browser, in localStorage when it can be used. */
export function browserDraftStore(): DraftStore {
  try {
    return globalThis.localStorage ? createDraftStore(globalThis.localStorage) : noDrafts;
  } catch {
    return noDrafts;
  }
}
