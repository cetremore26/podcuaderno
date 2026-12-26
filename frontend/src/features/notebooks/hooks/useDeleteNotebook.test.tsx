import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDeleteNotebook } from './useDeleteNotebook';

const mocks = vi.hoisted(() => ({
  deleteNotebook: vi.fn(),
  deleteNotebookAudio: vi.fn(),
  getAccessToken: vi.fn(),
}));

vi.mock('../api/notebooksApi', () => ({ deleteNotebook: mocks.deleteNotebook }));
vi.mock('@/features/generation', () => ({ deleteNotebookAudio: mocks.deleteNotebookAudio }));
vi.mock('@/core/http/session', () => ({ getAccessToken: mocks.getAccessToken }));

function wrapper({ children }: { readonly children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe('useDeleteNotebook', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('deletes the audio of the notebook on this device with it (B39)', async () => {
    mocks.deleteNotebook.mockResolvedValue(undefined);
    mocks.getAccessToken.mockReturnValue({ subject: 'u-1' });
    const { result } = renderHook(() => useDeleteNotebook(), { wrapper });

    await act(() => result.current.mutateAsync('n-1'));
    expect(mocks.deleteNotebookAudio).toHaveBeenCalledWith('u-1', 'n-1');
  });

  it('keeps the audio when the notebook was not deleted', async () => {
    mocks.deleteNotebook.mockRejectedValue(new Error('offline'));
    mocks.getAccessToken.mockReturnValue({ subject: 'u-1' });
    const { result } = renderHook(() => useDeleteNotebook(), { wrapper });

    await act(() => result.current.mutateAsync('n-1').catch(() => {}));
    expect(mocks.deleteNotebookAudio).not.toHaveBeenCalled();
  });

  it('has no audio to delete without a session', async () => {
    mocks.deleteNotebook.mockResolvedValue(undefined);
    mocks.getAccessToken.mockReturnValue(null);
    const { result } = renderHook(() => useDeleteNotebook(), { wrapper });

    await act(() => result.current.mutateAsync('n-1'));
    expect(mocks.deleteNotebookAudio).not.toHaveBeenCalled();
  });
});
