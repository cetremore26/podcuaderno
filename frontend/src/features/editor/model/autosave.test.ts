import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { concept, topic } from '@/test/outlines';
import { AutosaveQueue, type AutosaveDeps, type Confirmed, type SaveState } from './autosave';
import type { NotebookRevision, Outline } from './types';

const original: Outline = [topic('t', concept('a', 'Una tabla.'))];

function withText(text: string): Outline {
  return [topic('t', concept('a', text))];
}

function problem(status: number, type: string, code?: string): ApiError {
  return new ApiError({ type, title: 'x', status, code });
}

const conflict = () => problem(409, '/errors/conflict', 'notebook-changed');
const notFound = () => problem(404, '/errors/not-found');

/** A deferred promise, to keep a save in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setUp(confirmed: Confirmed = { version: 1, topics: original }) {
  const states: { state: SaveState; announce?: boolean; [key: string]: unknown }[] = [];
  const drafts = { save: vi.fn(() => true), remove: vi.fn() };
  let online = true;
  const deps = {
    save: vi.fn<(revision: NotebookRevision) => Promise<{ version: number }>>(),
    fetchLatest: vi.fn<() => Promise<Confirmed>>(),
    drafts,
    isOnline: () => online,
    onState: (state: SaveState, detail: object) => states.push({ state, ...detail }),
  } satisfies AutosaveDeps;
  const queue = new AutosaveQueue(deps, confirmed);
  return {
    queue,
    deps,
    drafts,
    states,
    last: () => states.at(-1),
    goOffline: () => {
      online = false;
    },
    goOnline: () => {
      online = true;
    },
  };
}

describe('AutosaveQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves one second after the last keystroke and confirms with the new version', async () => {
    const { queue, deps, drafts, states } = setUp();
    deps.save.mockResolvedValue({ version: 2 });

    queue.change(withText('Una'), 'text');
    await vi.advanceTimersByTimeAsync(800);
    queue.change(withText('Una tabla tiene'), 'text');
    await vi.advanceTimersByTimeAsync(999);
    expect(deps.save).not.toHaveBeenCalled();
    expect(queue.hasUnsavedChanges()).toBe(true);

    await vi.advanceTimersByTimeAsync(1);

    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(deps.save.mock.calls[0][0]).toEqual({ version: 1, topics: withText('Una tabla tiene') });
    expect(states.map((s) => s.state)).toEqual(['pending', 'saving', 'saved']);
    expect(states.every((s) => !s.announce)).toBe(true);
    expect(drafts.save).toHaveBeenCalledWith({
      baseVersion: 1,
      topics: withText('Una tabla tiene'),
    });
    expect(drafts.remove).toHaveBeenCalled();
    expect(queue.hasUnsavedChanges()).toBe(false);

    queue.change(withText('Otra'), 'text');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(deps.save.mock.calls[1][0].version).toBe(2);
  });

  it('saves at least every ten seconds while typing without pause', async () => {
    const { queue, deps } = setUp();
    deps.save.mockResolvedValue({ version: 2 });

    for (let elapsed = 0; elapsed < 10_000; elapsed += 500) {
      queue.change(withText(`texto ${elapsed}`), 'text');
      await vi.advanceTimersByTimeAsync(500);
    }

    expect(deps.save).toHaveBeenCalledTimes(1);
  });

  it('saves structure changes at once and sends the trimmed titles', async () => {
    const { queue, deps } = setUp();
    deps.save.mockResolvedValue({ version: 2 });

    queue.change([{ ...original[0], title: ' Tema t ' }, topic('u')], 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save.mock.calls[0][0].topics.map((t) => t.title)).toEqual(['Tema t', 'Tema u']);
  });

  it('keeps a single save in flight and sends the changes made meanwhile afterwards', async () => {
    const { queue, deps } = setUp();
    const first = deferred<{ version: number }>();
    deps.save.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ version: 3 });

    queue.change(withText('uno'), 'structure');
    queue.change(withText('dos'), 'structure');
    queue.change(withText('tres'), 'structure');
    expect(deps.save).toHaveBeenCalledTimes(1);

    first.resolve({ version: 2 });
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).toHaveBeenCalledTimes(2);
    expect(deps.save.mock.calls[1][0]).toEqual({ version: 2, topics: withText('tres') });
  });

  it('waits for the pause of a text change made while saving', async () => {
    const { queue, deps, last } = setUp();
    const first = deferred<{ version: number }>();
    deps.save.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ version: 3 });

    queue.change(withText('uno'), 'structure');
    queue.change(withText('uno y dos'), 'text');
    first.resolve({ version: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(last()?.state).toBe('pending');

    await vi.advanceTimersByTimeAsync(1_000);
    expect(deps.save.mock.calls[1][0]).toEqual({ version: 2, topics: withText('uno y dos') });
    expect(last()?.state).toBe('saved');
  });

  it('does not save when the outline is back to what the server has', async () => {
    const { queue, deps, last } = setUp();

    queue.change(withText('cambio'), 'text');
    queue.change(original, 'text');
    await vi.advanceTimersByTimeAsync(1_000);

    expect(deps.save).not.toHaveBeenCalled();
    expect(last()?.state).toBe('saved');
  });

  it('does not send an invalid outline and keeps it as a draft', async () => {
    const { queue, deps, drafts, last } = setUp();
    const untitled: Outline = [{ ...original[0], title: '  ' }];

    queue.change(untitled, 'text');
    await vi.advanceTimersByTimeAsync(1_000);

    expect(deps.save).not.toHaveBeenCalled();
    expect(last()).toEqual({ state: 'invalid', problem: 'invalid-title', announce: true });
    expect(drafts.save).toHaveBeenCalledWith({ baseVersion: 1, topics: untitled });
  });

  it('goes offline on a network error and retries when the connection is back', async () => {
    const { queue, deps, drafts, states, last } = setUp();
    deps.save
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ version: 2 });

    queue.change(withText('sin red'), 'structure');
    await vi.advanceTimersByTimeAsync(0);
    expect(last()).toEqual({ state: 'offline', draftStored: true, announce: true });
    expect(drafts.save).toHaveBeenCalled();

    queue.retryNow();
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).toHaveBeenCalledTimes(2);
    expect(last()).toEqual({ state: 'saved', announce: true });
    expect(states.filter((s) => s.announce).map((s) => s.state)).toEqual(['offline', 'saved']);
  });

  it('does not try while the browser is offline, and says when the draft could not be stored', async () => {
    const { queue, deps, drafts, last, goOffline, goOnline } = setUp();
    drafts.save.mockReturnValue(false);
    deps.save.mockResolvedValue({ version: 2 });
    goOffline();

    queue.change(withText('sin red'), 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).not.toHaveBeenCalled();
    expect(last()).toEqual({ state: 'offline', draftStored: false, announce: true });

    goOnline();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(deps.save).toHaveBeenCalledTimes(1);
  });

  it('retries server errors after 2, 5, 10 and then every 30 seconds', async () => {
    const { queue, deps, last } = setUp();
    deps.save.mockRejectedValue(problem(500, '/errors/internal'));

    queue.change(withText('x'), 'structure');
    await vi.advanceTimersByTimeAsync(0);
    expect(last()?.state).toBe('retrying');

    const attemptsAfter = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
      return deps.save.mock.calls.length;
    };
    expect(await attemptsAfter(1_999)).toBe(1);
    expect(await attemptsAfter(1)).toBe(2);
    expect(await attemptsAfter(5_000)).toBe(3);
    expect(await attemptsAfter(10_000)).toBe(4);
    expect(await attemptsAfter(30_000)).toBe(5);
    expect(await attemptsAfter(30_000)).toBe(6);
    queue.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(deps.save).toHaveBeenCalledTimes(7);
  });

  it('continues silently from the server version when it already has what was sent', async () => {
    const { queue, deps, last } = setUp();
    deps.save.mockRejectedValueOnce(conflict());
    deps.fetchLatest.mockResolvedValue({ version: 5, topics: withText('enviado') });

    queue.change(withText('enviado'), 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(last()?.state).toBe('saved');
  });

  it('resends the newer local changes on top of the server version after a lost answer', async () => {
    const { queue, deps } = setUp();
    const first = deferred<{ version: number }>();
    deps.save.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ version: 6 });
    deps.fetchLatest.mockResolvedValue({ version: 5, topics: withText('uno') });

    queue.change(withText('uno'), 'structure');
    queue.change(withText('uno y dos'), 'structure');
    first.reject(conflict());
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save.mock.calls[1][0]).toEqual({ version: 5, topics: withText('uno y dos') });
  });

  it('asks which version to keep when the server has other contents', async () => {
    const { queue, deps, drafts, last } = setUp();
    deps.save.mockRejectedValueOnce(conflict()).mockResolvedValueOnce({ version: 6 });
    deps.fetchLatest.mockResolvedValue({ version: 5, topics: withText('de otro lugar') });

    queue.change(withText('mío'), 'structure');
    await vi.advanceTimersByTimeAsync(0);
    expect(last()).toEqual({ state: 'conflict', announce: true });

    queue.change(withText('mío y más'), 'text');
    expect(drafts.save).toHaveBeenLastCalledWith({ baseVersion: 1, topics: withText('mío y más') });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(deps.save).toHaveBeenCalledTimes(1);

    queue.keepMine();
    await vi.advanceTimersByTimeAsync(0);
    expect(deps.save.mock.calls[1][0]).toEqual({ version: 5, topics: withText('mío y más') });
    expect(last()?.state).toBe('saved');
  });

  it('drops the local changes when the other version is chosen', async () => {
    const { queue, deps, drafts, last } = setUp();
    deps.save.mockRejectedValueOnce(conflict());
    deps.fetchLatest.mockResolvedValue({ version: 5, topics: withText('de otro lugar') });

    queue.change(withText('mío'), 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(queue.takeTheirs()).toEqual(withText('de otro lugar'));
    expect(drafts.remove).toHaveBeenCalled();
    expect(last()?.state).toBe('saved');
    expect(queue.hasUnsavedChanges()).toBe(false);
    queue.keepMine(); // nothing to keep any more
    expect(queue.takeTheirs()).toEqual(withText('de otro lugar'));
  });

  it('retries when the latest version cannot be read after a conflict', async () => {
    const { queue, deps, last } = setUp();
    deps.save.mockRejectedValue(conflict());
    deps.fetchLatest.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    queue.change(withText('mío'), 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(last()?.state).toBe('offline');
  });

  it('stops and drops the draft when the notebook no longer exists', async () => {
    const { queue, deps, drafts, last } = setUp();
    deps.save.mockRejectedValue(notFound());

    queue.change(withText('x'), 'structure');
    await vi.advanceTimersByTimeAsync(0);
    expect(last()).toEqual({ state: 'gone', announce: true });
    expect(drafts.remove).toHaveBeenCalled();

    queue.change(withText('y'), 'structure');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(deps.save).toHaveBeenCalledTimes(1);
  });

  it('reports a notebook deleted while resolving a conflict as gone', async () => {
    const { queue, deps, last } = setUp();
    deps.save.mockRejectedValue(conflict());
    deps.fetchLatest.mockRejectedValue(notFound());

    queue.change(withText('x'), 'structure');
    await vi.advanceTimersByTimeAsync(0);

    expect(last()?.state).toBe('gone');
  });

  it('shows a rejected outline and does not retry it until the next change', async () => {
    const { queue, deps, last } = setUp();
    deps.save
      .mockRejectedValueOnce(problem(422, '/errors/business-rule', 'notebook-too-long'))
      .mockResolvedValueOnce({ version: 2 });

    queue.change(withText('x'), 'structure');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(last()).toEqual({ state: 'rejected', code: 'notebook-too-long', announce: true });

    queue.change(withText('xy'), 'text');
    expect(last()?.state).toBe('rejected');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(deps.save).toHaveBeenCalledTimes(2);
  });

  it('sends the changes made while a rejected save was in flight', async () => {
    const { queue, deps } = setUp();
    const first = deferred<{ version: number }>();
    deps.save.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ version: 2 });

    queue.change(withText('x'), 'structure');
    queue.change(withText('xy'), 'structure');
    first.reject(problem(400, '/errors/validation'));
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).toHaveBeenCalledTimes(2);
  });

  it('keeps the draft when the session ended', async () => {
    const { queue, deps, drafts, last } = setUp();
    deps.save.mockRejectedValue(problem(401, '/errors/unauthenticated'));

    queue.change(withText('x'), 'structure');
    await vi.advanceTimersByTimeAsync(60_000);

    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(last()?.state).toBe('pending');
    expect(drafts.remove).not.toHaveBeenCalled();
  });

  it('resumes a draft that starts from the server version', async () => {
    const { queue, deps } = setUp();
    deps.save.mockResolvedValue({ version: 2 });

    expect(queue.recover({ baseVersion: 1, topics: withText('recuperado') })).toBe('applied');
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save.mock.calls[0][0]).toEqual({ version: 1, topics: withText('recuperado') });
  });

  it('drops a draft the server already has', () => {
    const { queue, drafts } = setUp();

    expect(queue.recover({ baseVersion: 0, topics: original })).toBe('discarded');
    expect(drafts.remove).toHaveBeenCalled();
  });

  it('asks which version to keep when the server moved on with other contents', async () => {
    const { queue, deps, drafts, last } = setUp({ version: 4, topics: original });
    deps.save.mockResolvedValue({ version: 5 });

    expect(queue.recover({ baseVersion: 2, topics: withText('recuperado') })).toBe('conflict');
    expect(last()?.state).toBe('conflict');
    queue.change(withText('recuperado y más'), 'text');
    expect(drafts.save).toHaveBeenLastCalledWith({
      baseVersion: 2,
      topics: withText('recuperado y más'),
    });

    queue.keepMine();
    await vi.advanceTimersByTimeAsync(0);
    expect(deps.save.mock.calls[0][0]).toEqual({
      version: 4,
      topics: withText('recuperado y más'),
    });
  });

  it('stores the draft when the page is hidden, only with unsaved changes', () => {
    const { queue, drafts } = setUp();

    queue.flushDraft();
    expect(drafts.save).not.toHaveBeenCalled();

    queue.change(withText('x'), 'text');
    queue.flushDraft();
    expect(drafts.save).toHaveBeenCalledWith({ baseVersion: 1, topics: withText('x') });
  });

  it('sends what was waiting for a pause and keeps the draft when the editor closes', async () => {
    const { queue, deps, drafts } = setUp();
    deps.save.mockResolvedValue({ version: 2 });

    queue.change(withText('casi'), 'text');
    queue.leave();
    await vi.advanceTimersByTimeAsync(0);

    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(drafts.save).toHaveBeenCalledWith({ baseVersion: 1, topics: withText('casi') });
    expect(drafts.remove).not.toHaveBeenCalled();
  });

  it('stops its timers and ignores late answers once disposed', async () => {
    const { queue, deps, states } = setUp();
    const first = deferred<{ version: number }>();
    deps.save.mockReturnValueOnce(first.promise);

    queue.change(withText('x'), 'structure');
    queue.change(withText('xy'), 'text');
    queue.dispose();
    first.resolve({ version: 2 });
    await vi.advanceTimersByTimeAsync(5_000);
    queue.change(withText('z'), 'structure');

    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(states.map((s) => s.state)).toEqual(['saving']);
  });
});
