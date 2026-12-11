import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/core/http/httpClient';
import {
  createNotebook,
  deleteNotebook,
  getNotebook,
  listNotebooks,
  renameNotebook,
} from './notebooksApi';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

describe('notebooksApi', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('lists, reads, creates, renames and deletes with the session', async () => {
    await listNotebooks();
    await getNotebook('n/1');
    await createNotebook({ title: 'Bases de datos' });
    await renameNotebook({ id: 'n/1', title: 'BD' });
    await deleteNotebook('n-1');

    const calls = vi
      .mocked(requestJson)
      .mock.calls.map(([path, init, options]) => [path, init?.method, init?.body, options]);
    expect(calls).toEqual([
      ['/notebooks', undefined, undefined, undefined],
      ['/notebooks/n%2F1', undefined, undefined, undefined],
      ['/notebooks', 'POST', '{"title":"Bases de datos"}', undefined],
      ['/notebooks/n%2F1', 'PATCH', '{"title":"BD"}', undefined],
      ['/notebooks/n-1', 'DELETE', undefined, undefined],
    ]);
  });

  it('creates a notebook with the topics and concepts confirmed from an import', async () => {
    await createNotebook({
      title: 'BD',
      topics: [{ title: 'Llaves', concepts: [{ title: 'Primaria', text: 'Identifica la fila.' }] }],
    });

    expect(JSON.parse(String(vi.mocked(requestJson).mock.calls[0][1]?.body))).toEqual({
      title: 'BD',
      topics: [{ title: 'Llaves', concepts: [{ title: 'Primaria', text: 'Identifica la fila.' }] }],
    });
  });
});
