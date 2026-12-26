import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { journalKey } from '@/core/audio/client/generationJournal';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import type { SpeechScript, SpeechSegment } from '@/core/audio/script/types';
import type { PlannedSegment } from '@/core/audio/services/GenerateNotebookSpeech';
import type { WorkerMessage } from '@/core/audio/worker/protocol';
import { isRunning, useSpeechGeneration } from './useSpeechGeneration';

const mocks = vi.hoisted(() => ({
  acquireSpeechLock: vi.fn(),
  requestPersistence: vi.fn(),
  release: vi.fn(),
  start: vi.fn(),
  pause: vi.fn(),
  running: false,
}));

vi.mock('@/core/audio/client/generationLock', () => ({
  acquireSpeechLock: mocks.acquireSpeechLock,
}));
vi.mock('@/core/audio/client/storageInfo', () => ({
  requestPersistence: mocks.requestPersistence,
}));
vi.mock('@/core/audio/client/SpeechGenerationClient', () => ({
  SpeechGenerationClient: class {
    get running() {
      return mocks.running;
    }
    start(...args: unknown[]) {
      mocks.running = true;
      mocks.start(...args);
    }
    pause() {
      mocks.running = false;
      mocks.pause();
    }
  },
}));
vi.mock('../api/audioDevice', () => ({
  VOICE_ENGINE: 'synthetic',
  voiceProfile: () => ({ settings: { voice: 'synthetic', speed: 1 } }),
}));

const location: AudioLocation = { subject: 'u-1', notebookId: 'n-1' };
const script: SpeechScript = { notebookId: 'n-1', segments: [], skipped: [] };

function segment(conceptId: string | null, title: string): SpeechSegment {
  const base = { topicId: 't-1', title, parts: [], characters: 10 };
  return conceptId === null ? { ...base, kind: 'topic' } : { ...base, kind: 'concept', conceptId };
}

const topic = segment(null, 'Modelo relacional');
const table = segment('c-1', 'Tabla');
const key = segment('c-2', 'Llave');
const plan: PlannedSegment[] = [
  { segment: topic, key: 'k-0', parts: [], characters: 20 },
  { segment: table, key: 'k-1', parts: [], characters: 40 },
  { segment: key, key: 'k-2', parts: [], characters: 40 },
];

function render(options: { plan?: PlannedSegment[] | undefined; readyConcepts?: number } = {}) {
  const refresh = vi.fn();
  const hook = renderHook(() =>
    useSpeechGeneration({
      script,
      location,
      plan: 'plan' in options ? options.plan : plan,
      readyConcepts: options.readyConcepts ?? 0,
      refresh,
    }),
  );
  return { ...hook, refresh };
}

/** The listener the page gave the worker client. */
function worker(): (message: WorkerMessage) => void {
  const call = mocks.start.mock.calls.at(-1) as [unknown, (message: WorkerMessage) => void];
  return call[1];
}

function journal(): Record<string, unknown> | null {
  const raw = localStorage.getItem(journalKey('u-1', 'n-1'));
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

const count = (done: number) => ({
  doneSegments: done,
  totalSegments: 3,
  doneCharacters: done === 0 ? 0 : 20 + (done - 1) * 40,
  totalCharacters: 100,
});

describe('useSpeechGeneration', () => {
  beforeEach(() => {
    mocks.running = false;
    mocks.acquireSpeechLock.mockResolvedValue({ release: mocks.release });
    mocks.requestPersistence.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('says which phases have the worker running', () => {
    expect(isRunning({ kind: 'starting' })).toBe(true);
    expect(isRunning({ kind: 'preparing' })).toBe(true);
    expect(isRunning({ kind: 'paused' })).toBe(false);
    expect(isRunning({ kind: 'idle' })).toBe(false);
  });

  it('generates with the progress, the milestones and the result of B36 and B38', async () => {
    const { result, refresh } = render();
    expect(result.current.phase).toEqual({ kind: 'idle' });

    await act(() => result.current.start());
    expect(mocks.start).toHaveBeenCalledWith(
      { script, location, engine: 'synthetic' },
      expect.any(Function),
    );
    expect(mocks.requestPersistence).toHaveBeenCalled();
    expect(result.current.announcement).toBe('Generando el audio');
    expect(journal()).toMatchObject({ state: 'running', voice: 'synthetic' });

    const send = worker();
    act(() => send({ type: 'engine', threads: 4 }));
    expect(result.current.threads).toBe(4);
    act(() =>
      send({
        type: 'event',
        event: { type: 'voice', progress: { stage: 'download', loaded: 10, total: 100 } },
      }),
    );
    expect(result.current.phase).toEqual({ kind: 'downloading', loaded: 10, total: 100 });
    act(() => send({ type: 'event', event: { type: 'voice', progress: { stage: 'prepare' } } }));
    expect(result.current.phase).toEqual({ kind: 'preparing' });

    act(() => send({ type: 'event', event: { type: 'started', ...count(0) } }));
    expect(result.current.phase).toMatchObject({ kind: 'generating', percent: 0, current: null });

    act(() => send({ type: 'event', event: { type: 'segment', segment: topic, key: 'k-0' } }));
    expect(result.current.phase).toMatchObject({
      current: { title: 'Modelo relacional', conceptNumber: null },
    });
    expect(journal()).toMatchObject({ segment: 'k-0' });
    act(() => send({ type: 'event', event: { type: 'progress', key: 'k-0', ...count(1) } }));
    expect(result.current.phase).toMatchObject({ percent: 20 });

    act(() => send({ type: 'event', event: { type: 'segment', segment: table, key: 'k-1' } }));
    expect(result.current.phase).toMatchObject({ current: { title: 'Tabla', conceptNumber: 1 } });
    act(() => send({ type: 'event', event: { type: 'progress', key: 'k-1', ...count(2) } }));
    expect(result.current.phase).toMatchObject({ percent: 60 });
    expect(result.current.announcement).toBe('50 %');
    expect([...result.current.generated]).toEqual(['k-0', 'k-1']);

    act(() => send({ type: 'event', event: { type: 'segment', segment: key, key: 'k-2' } }));
    act(() => send({ type: 'event', event: { type: 'progress', key: 'k-2', ...count(3) } }));
    act(() =>
      send({
        type: 'event',
        event: { type: 'finished', generatedSegments: 3, seconds: 12, audioSeconds: 60 },
      }),
    );
    expect(result.current.phase).toEqual({
      kind: 'finished',
      seconds: 12,
      generatedConcepts: 2,
      realTimeFactor: 0.2,
    });
    expect(result.current.announcement).toBe('El audio está listo');
    expect(mocks.release).toHaveBeenCalled();
    expect(journal()).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it('forgets what it generated once the audio is deleted', async () => {
    const { result } = render();
    await act(() => result.current.start());
    act(() => worker()({ type: 'event', event: { type: 'started', ...count(0) } }));
    act(() => worker()({ type: 'event', event: { type: 'progress', key: 'k-0', ...count(1) } }));
    act(() =>
      worker()({
        type: 'event',
        event: { type: 'finished', generatedSegments: 1, seconds: 1, audioSeconds: 5 },
      }),
    );
    expect(result.current.generated.size).toBe(1);

    act(() => result.current.reset());
    expect(result.current.generated.size).toBe(0);
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('has no real-time factor when nothing was generated', async () => {
    const { result } = render();
    await act(() => result.current.start());
    act(() =>
      worker()({
        type: 'event',
        event: { type: 'finished', generatedSegments: 0, seconds: 0, audioSeconds: 0 },
      }),
    );
    expect(result.current.phase).toMatchObject({ realTimeFactor: null, generatedConcepts: 0 });
  });

  it('waits when another tab is generating', async () => {
    mocks.acquireSpeechLock.mockResolvedValue(null);
    const { result } = render();
    await act(() => result.current.start());
    expect(result.current.phase).toEqual({ kind: 'busy-elsewhere' });
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it('shows the error of the worker and keeps the journal paused', async () => {
    const { result, refresh } = render();
    await act(() => result.current.start());
    act(() => worker()({ type: 'error', code: 'download', detail: 'offline' }));
    expect(result.current.phase).toEqual({
      kind: 'failed',
      failure: { type: 'error', code: 'download', detail: 'offline' },
    });
    expect(journal()).toMatchObject({ state: 'paused' });
    expect(mocks.release).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it('pauses and goes on', async () => {
    const { result, refresh } = render();
    await act(() => result.current.start());
    act(() => result.current.pause());
    expect(mocks.pause).toHaveBeenCalled();
    expect(result.current.phase).toEqual({ kind: 'paused' });
    expect(journal()).toMatchObject({ state: 'paused' });
    expect(refresh).toHaveBeenCalled();

    act(() => result.current.resume());
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2));
    expect(result.current.resumedWith).toBeNull();
  });

  it('goes on by itself after the tab closed while generating (ADR-0021 §12)', async () => {
    localStorage.setItem(
      journalKey('u-1', 'n-1'),
      JSON.stringify({
        state: 'running',
        voice: 'synthetic',
        speed: 1,
        segment: 'k-1',
        interruptions: 0,
      }),
    );
    const { result } = render({ readyConcepts: 1 });
    await waitFor(() => expect(mocks.start).toHaveBeenCalled());
    expect(result.current.resumedWith).toBe(1);
  });

  it('stays paused when it was paused', () => {
    localStorage.setItem(
      journalKey('u-1', 'n-1'),
      JSON.stringify({
        state: 'paused',
        voice: 'synthetic',
        speed: 1,
        segment: null,
        interruptions: 0,
      }),
    );
    const { result } = render();
    expect(result.current.phase).toEqual({ kind: 'paused' });
  });

  it('stops after the tab closed twice on the same segment', () => {
    localStorage.setItem(
      journalKey('u-1', 'n-1'),
      JSON.stringify({
        state: 'running',
        voice: 'synthetic',
        speed: 1,
        segment: 'k-2',
        interruptions: 1,
      }),
    );
    const { result } = render();
    expect(result.current.phase).toEqual({ kind: 'stuck', title: 'Llave' });
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it('does not know the segment of a loop when the notebook changed', () => {
    localStorage.setItem(
      journalKey('u-1', 'n-1'),
      JSON.stringify({
        state: 'running',
        voice: 'synthetic',
        speed: 1,
        segment: 'gone',
        interruptions: 1,
      }),
    );
    const { result } = render();
    expect(result.current.phase).toEqual({ kind: 'stuck', title: null });
  });

  it('waits for the plan before reading the journal', () => {
    localStorage.setItem(
      journalKey('u-1', 'n-1'),
      JSON.stringify({
        state: 'paused',
        voice: 'synthetic',
        speed: 1,
        segment: null,
        interruptions: 0,
      }),
    );
    const { result } = render({ plan: undefined });
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('pauses when the page is left, and goes on without counting a close', async () => {
    const { result, unmount } = render();
    await act(() => result.current.start());
    unmount();
    expect(mocks.pause).toHaveBeenCalled();
    expect(mocks.release).toHaveBeenCalled();
    expect(journal()).toMatchObject({ state: 'left' });
  });

  it('lets the lock go when the page is left while it was being taken', async () => {
    let grant: (lock: unknown) => void = () => {};
    mocks.acquireSpeechLock.mockReturnValue(new Promise((resolve) => (grant = resolve)));
    const { result, unmount } = render();
    let started: Promise<void> = Promise.resolve();
    act(() => {
      started = result.current.start();
    });
    unmount();
    grant({ release: mocks.release });
    await started;
    expect(mocks.release).toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
  });
});
