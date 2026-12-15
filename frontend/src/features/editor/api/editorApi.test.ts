import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/core/http/httpClient';
import { getEditableNotebook, saveNotebook } from './editorApi';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

describe('editorApi', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('reads the notebook and saves its snapshot with PUT and the version', async () => {
    const signal = new AbortController().signal;
    const revision = {
      version: 7,
      topics: [
        { id: 't', title: 'T', concepts: [{ id: 'c', title: 'C', text: 'x', spokenText: null }] },
      ],
    };

    await getEditableNotebook('n/1');
    await saveNotebook('n/1', revision, signal);

    const [read, save] = vi.mocked(requestJson).mock.calls;
    expect(read[0]).toBe('/notebooks/n%2F1');
    expect(save[0]).toBe('/notebooks/n%2F1');
    expect(save[1]?.method).toBe('PUT');
    expect(save[1]?.signal).toBe(signal);
    expect(JSON.parse(String(save[1]?.body))).toEqual(revision);
  });
});
