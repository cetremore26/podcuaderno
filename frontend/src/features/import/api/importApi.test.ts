import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/core/http/httpClient';
import { importFile, importText } from './importApi';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

describe('importApi', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('sends pasted text as JSON with the session', async () => {
    await importText('# Tema');

    expect(vi.mocked(requestJson).mock.calls[0]).toEqual([
      '/imports',
      { method: 'POST', body: '{"text":"# Tema"}' },
    ]);
  });

  it('sends a file as multipart in the "file" part', async () => {
    const file = new File(['# Tema'], 'apuntes.md');

    await importFile(file);

    const [path, init] = vi.mocked(requestJson).mock.calls[0];
    expect(path).toBe('/imports');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get('file')).toBe(file);
  });
});
