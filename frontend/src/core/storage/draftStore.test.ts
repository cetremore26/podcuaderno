import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserDraftStore, createDraftStore, type StoredDraft } from './draftStore';

/** Minimal Web Storage kept in a Map. */
class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const draft: StoredDraft = { baseVersion: 3, topics: [{ id: 't-1' }], savedAt: 1_000 };

describe('draftStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('keeps one draft per user and notebook', () => {
    const storage = new MemoryStorage();
    const drafts = createDraftStore(storage);

    expect(drafts.save('ana', 'n-1', draft)).toBe(true);
    drafts.save('ana', 'n-2', { ...draft, baseVersion: 9 });
    drafts.save('luis', 'n-1', { ...draft, baseVersion: 7 });

    expect(storage.getItem('podcuaderno:draft:ana:n-1')).toBe(JSON.stringify(draft));
    expect(drafts.load('ana', 'n-1')).toEqual(draft);
    expect(drafts.load('ana', 'n-2')?.baseVersion).toBe(9);
    expect(drafts.load('luis', 'n-1')?.baseVersion).toBe(7);
    expect(drafts.load('ana', 'n-3')).toBeNull();

    drafts.remove('ana', 'n-2');
    expect(drafts.load('ana', 'n-2')).toBeNull();
  });

  it('removes every draft of a user and only of that user', () => {
    const storage = new MemoryStorage();
    storage.setItem('other-app', 'x');
    const drafts = createDraftStore(storage);
    drafts.save('ana', 'n-1', draft);
    drafts.save('ana', 'n-2', draft);
    drafts.save('luis', 'n-1', draft);

    expect(drafts.hasAnyOf('ana')).toBe(true);
    drafts.removeAllOf('ana');

    expect(drafts.hasAnyOf('ana')).toBe(false);
    expect(drafts.hasAnyOf('luis')).toBe(true);
    expect(storage.getItem('other-app')).toBe('x');
  });

  it('reports a full storage instead of throwing', () => {
    const storage = new MemoryStorage();
    storage.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };

    expect(createDraftStore(storage).save('ana', 'n-1', draft)).toBe(false);
  });

  it('ignores a stored value that is not a draft', () => {
    const storage = new MemoryStorage();
    const drafts = createDraftStore(storage);
    storage.setItem('podcuaderno:draft:ana:n-1', '{not json');
    storage.setItem('podcuaderno:draft:ana:n-2', JSON.stringify({ topics: [] }));

    expect(drafts.load('ana', 'n-1')).toBeNull();
    expect(drafts.load('ana', 'n-2')).toBeNull();
  });

  it('uses localStorage in the browser, or stores nothing without it', () => {
    browserDraftStore().save('ana', 'n-1', draft);
    expect(localStorage.getItem('podcuaderno:draft:ana:n-1')).not.toBeNull();

    vi.stubGlobal('localStorage', undefined);
    const none = browserDraftStore();
    expect(none.save('ana', 'n-1', draft)).toBe(false);
    expect(none.load('ana', 'n-1')).toBeNull();
    expect(none.hasAnyOf('ana')).toBe(false);
    none.remove('ana', 'n-1');
    none.removeAllOf('ana');
  });
});
