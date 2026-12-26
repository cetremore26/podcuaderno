import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { MemoryDirectory } from '@/test/memoryOpfs';
import {
  audioStore,
  deleteNotebookAudio,
  deleteUserAudio,
  missingVoiceBytes,
  voiceProfile,
} from '../api/audioDevice';
import type { SavedNotebook } from '../model/types';
import { useAudioStatus } from './useAudioStatus';
import { useDeleteNotebookAudio, useVoiceProfile } from './useAudioDevice';
import { useConceptAudio } from './useConceptAudio';
import { useHasNotebookAudio } from './useHasNotebookAudio';
import { useSavedNotebook } from './useSavedNotebook';
import { useWakeLock } from './useWakeLock';

const mocks = vi.hoisted(() => ({ missingBytes: vi.fn(), requestJson: vi.fn() }));

vi.mock('@/core/audio/adapters/models/modelStore', () => ({
  ModelStore: class {
    missingBytes = mocks.missingBytes;
  },
}));
vi.mock('@/core/http/httpClient', () => ({ requestJson: mocks.requestJson }));

const location = { subject: 'u-1', notebookId: 'n-1' };
let root: MemoryDirectory;
const originalStorage = Object.getOwnPropertyDescriptor(navigator, 'storage');

function useStorage(storage: unknown) {
  Object.defineProperty(navigator, 'storage', { value: storage, configurable: true });
}

async function writeSegment(subject: string, notebookId: string, key: string) {
  const writer = await audioStore().create({ subject, notebookId }, key, 22_050);
  writer.write(Float32Array.of(0.5, -0.5));
  writer.commit();
}

function wrapper({ children }: { readonly children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const notebook: SavedNotebook = {
  id: 'n-1',
  title: 'Bases de datos',
  updatedAt: '2026-12-01T10:00:00Z',
  topics: [
    {
      id: 't-1',
      title: 'Modelo relacional',
      concepts: [{ id: 'c-1', title: 'Tabla', text: 'Filas y columnas.', spokenText: null }],
    },
  ],
};

beforeEach(() => {
  root = new MemoryDirectory();
  useStorage({
    getDirectory: () => Promise.resolve(root),
    estimate: () => Promise.resolve({ quota: 1000, usage: 400 }),
  });
  vi.stubGlobal('Worker', class {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  if (originalStorage) Object.defineProperty(navigator, 'storage', originalStorage);
  else Reflect.deleteProperty(navigator, 'storage');
});

describe('audio device', () => {
  it('asks the model store for the voice still to download', async () => {
    mocks.missingBytes.mockResolvedValue(1234);
    await expect(missingVoiceBytes()).resolves.toBe(1234);
    expect(voiceProfile().settings.voice).not.toBe('synthetic');
    expect(useVoiceProfile()).toBe(voiceProfile());
  });

  it('deletes the audio of a notebook and of a user', async () => {
    await writeSegment('u-1', 'n-1', 'k-1');
    await writeSegment('u-1', 'n-2', 'k-2');
    await writeSegment('u-2', 'n-3', 'k-3');

    await deleteNotebookAudio('u-1', 'n-1');
    expect((await audioStore().keys(location)).size).toBe(0);
    expect((await audioStore().keys({ subject: 'u-1', notebookId: 'n-2' })).size).toBe(1);

    await deleteUserAudio('u-1');
    expect((await audioStore().keys({ subject: 'u-1', notebookId: 'n-2' })).size).toBe(0);
    expect((await audioStore().keys({ subject: 'u-2', notebookId: 'n-3' })).size).toBe(1);
  });

  it('has nothing to delete in a browser without OPFS', async () => {
    useStorage({ getDirectory: () => Promise.reject(new Error('no OPFS')) });
    await expect(deleteNotebookAudio('u-1', 'n-1')).resolves.toBeUndefined();
    await expect(deleteUserAudio('u-1')).resolves.toBeUndefined();
  });

  it('deletes the audio of the open notebook', async () => {
    await writeSegment('u-1', 'n-1', 'k-1');
    const { result } = renderHook(() => useDeleteNotebookAudio(location));
    await result.current();
    expect((await audioStore().keys(location)).size).toBe(0);
  });
});

describe('useAudioStatus', () => {
  it('knows the segments, what is stored, the voice to download and the free space', async () => {
    mocks.missingBytes.mockResolvedValue(92);
    const { result } = renderHook(() => useAudioStatus(notebook, 'u-1', true), { wrapper });
    expect(result.current.location).toEqual(location);
    expect(result.current.script.segments).toHaveLength(2);

    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.query.data).toMatchObject({
      stored: new Set(),
      sizeBytes: 0,
      missingVoiceBytes: 92,
      freeBytes: 600,
    });
    expect(result.current.query.data?.plan).toHaveLength(2);
  });

  it('does not count the voice when the model store fails', async () => {
    mocks.missingBytes.mockRejectedValue(new Error('no Cache Storage'));
    const { result } = renderHook(() => useAudioStatus(notebook, 'u-1', true), { wrapper });
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.query.data?.missingVoiceBytes).toBe(0);
  });
});

describe('useHasNotebookAudio', () => {
  it('says whether this device keeps some audio of the notebook', async () => {
    const empty = renderHook(() => useHasNotebookAudio('u-1', 'n-1'), { wrapper });
    await waitFor(() => expect(empty.result.current).toBe(false));

    await writeSegment('u-1', 'n-1', 'k-1');
    const kept = renderHook(() => useHasNotebookAudio('u-1', 'n-1'), { wrapper });
    await waitFor(() => expect(kept.result.current).toBe(true));
  });
});

describe('useConceptAudio', () => {
  it('opens a blob: URL of the concept and revokes it when it closes', async () => {
    const createObjectURL = vi.fn(() => 'blob:k-1');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
    await writeSegment('u-1', 'n-1', 'k-1');

    const { result, unmount } = renderHook(() => useConceptAudio(location, 'k-1'));
    await waitFor(() => expect(result.current).toBe('blob:k-1'));
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:k-1');
  });

  it('has nothing to play without a key or a stored segment', async () => {
    const none = renderHook(() => useConceptAudio(location, null));
    expect(none.result.current).toBeNull();

    const missing = renderHook(() => useConceptAudio(location, 'gone'));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(missing.result.current).toBeNull();
    missing.unmount();
  });
});

describe('useSavedNotebook', () => {
  it('reads the saved notebook', async () => {
    mocks.requestJson.mockResolvedValue(notebook);
    const { result } = renderHook(() => useSavedNotebook('n 1'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(notebook));
    expect(mocks.requestJson).toHaveBeenCalledWith('/notebooks/n%201');
  });

  it('does not retry a notebook that does not exist', async () => {
    mocks.requestJson.mockRejectedValue(
      new ApiError({ type: '/errors/not-found', title: 'Not found', status: 404 }),
    );
    const { result } = renderHook(() => useSavedNotebook('n-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mocks.requestJson).toHaveBeenCalledTimes(1);
  });

  it('retries when the server fails', async () => {
    mocks.requestJson
      .mockRejectedValueOnce(new ApiError({ type: 'about:blank', title: 'Error', status: 503 }))
      .mockResolvedValue(notebook);
    const { result } = renderHook(() => useSavedNotebook('n-1'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(notebook), { timeout: 3000 });
    expect(mocks.requestJson).toHaveBeenCalledTimes(2);
  });
});

describe('useWakeLock', () => {
  it('keeps the screen on while generating and asks again when the page comes back', async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });

    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: true },
    });
    expect(request).toHaveBeenCalledWith('screen');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(request).toHaveBeenCalledTimes(2);
    await Promise.resolve();

    rerender({ active: false });
    await waitFor(() => expect(release).toHaveBeenCalled());
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('releases a lock granted after the generation stopped, and survives a refusal', async () => {
    const release = vi.fn(() => Promise.resolve());
    let grant: (lock: unknown) => void = () => {};
    const request = vi
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (grant = resolve)))
      .mockRejectedValue(new Error('NotAllowedError'));
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });

    const { unmount } = renderHook(() => useWakeLock(true));
    unmount();
    grant({ release });
    await waitFor(() => expect(release).toHaveBeenCalled());

    renderHook(() => useWakeLock(true)).unmount();
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('lets the screen sleep in a browser without Wake Lock', () => {
    expect(() => renderHook(() => useWakeLock(true)).unmount()).not.toThrow();
  });
});
