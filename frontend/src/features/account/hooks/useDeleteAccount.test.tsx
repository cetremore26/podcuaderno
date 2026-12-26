import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDeleteAccount } from './useDeleteAccount';

const mocks = vi.hoisted(() => ({
  deleteAccount: vi.fn(),
  clearEditorDrafts: vi.fn(),
  deleteUserAudio: vi.fn(),
  getAccessToken: vi.fn(),
}));

vi.mock('../api/accountApi', () => ({ deleteAccount: mocks.deleteAccount }));
vi.mock('@/features/editor', () => ({ clearEditorDrafts: mocks.clearEditorDrafts }));
vi.mock('@/features/generation', () => ({ deleteUserAudio: mocks.deleteUserAudio }));
vi.mock('@/core/http/session', () => ({ getAccessToken: mocks.getAccessToken }));

function wrapper({ children }: { readonly children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('useDeleteAccount', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('leaves no drafts and no generated audio of the account on this device (B39)', async () => {
    mocks.deleteAccount.mockResolvedValue(undefined);
    mocks.deleteUserAudio.mockResolvedValue(undefined);
    mocks.getAccessToken.mockReturnValue({ subject: 'u-1' });
    const { result } = renderHook(() => useDeleteAccount(), { wrapper });

    await act(() => result.current.mutateAsync('ana@example.com'));
    expect(mocks.deleteAccount).toHaveBeenCalledWith('ana@example.com');
    expect(mocks.clearEditorDrafts).toHaveBeenCalledWith('u-1');
    expect(mocks.deleteUserAudio).toHaveBeenCalledWith('u-1');
  });

  it('has nothing of the device to clear without a session', async () => {
    mocks.deleteAccount.mockResolvedValue(undefined);
    mocks.getAccessToken.mockReturnValue(null);
    const { result } = renderHook(() => useDeleteAccount(), { wrapper });

    await act(() => result.current.mutateAsync('ana@example.com'));
    expect(mocks.deleteUserAudio).not.toHaveBeenCalled();
  });
});
