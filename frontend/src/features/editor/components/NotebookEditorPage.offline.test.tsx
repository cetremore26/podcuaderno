import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { setAccessToken } from '@/core/http/session';
import { concept, topic } from '@/test/outlines';
import { renderWithProviders } from '@/test/renderWithProviders';
import { NotebookEditorPage } from './NotebookEditorPage';

const api = vi.hoisted(() => ({ getEditableNotebook: vi.fn(), saveNotebook: vi.fn() }));
vi.mock('../api/editorApi', () => api);

const DRAFT_KEY = 'podcuaderno:draft:ana:n-1';

function notebook(version: number, text: string) {
  return {
    id: 'n-1',
    title: 'Bases de datos',
    updatedAt: '2026-12-14T12:00:00Z',
    version,
    characterCount: text.length,
    topics: [
      { ...topic('t-1', { ...concept('c-1', text), title: 'Tablas' }), title: 'Modelo relacional' },
    ],
  };
}

function storeDraft(baseVersion: number, text: string) {
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({ baseVersion, topics: notebook(baseVersion, text).topics, savedAt: 1 }),
  );
}

function storedDraft(): { baseVersion: number; topics: { concepts: { text: string }[] }[] } | null {
  return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function renderPage() {
  renderWithProviders(
    <Routes>
      <Route path="/cuadernos/:notebookId" element={<NotebookEditorPage />} />
    </Routes>,
    { route: '/cuadernos/n-1' },
  );
  await screen.findByRole('heading', { level: 1, name: 'Bases de datos' });
}

async function typeInTablas(text: string) {
  await user().click(screen.getByRole('button', { name: 'Tablas' }));
  await user().type(screen.getByLabelText('Texto'), text);
  await act(() => vi.advanceTimersByTimeAsync(1_000));
}

function savedText(call: number): string {
  return api.saveNotebook.mock.calls[call][1].topics[0].concepts[0].text;
}

/** The live region of the save status; dnd-kit adds another one for its announcements. */
function saveAnnouncement() {
  return document.querySelector('.save-status + [role="status"]');
}

describe('NotebookEditorPage without connection and with conflicts', () => {
  beforeEach(() => {
    // An editor closed by the previous test may have kept its unsaved changes as a draft.
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setAccessToken({ value: 'token', expiresAt: Date.now() + 600_000, subject: 'ana' });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
    setAccessToken(null);
    localStorage.clear();
  });

  it('keeps the changes on this device without connection and sends them when it is back', async () => {
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'Filas.'));
    api.saveNotebook
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ ...notebook(4, ''), version: 4 });
    await renderPage();

    await typeInTablas(' Columnas.');

    await waitFor(() =>
      expect(saveAnnouncement()).toHaveTextContent(
        'Sin conexión: tus cambios se guardarán al volver',
      ),
    );
    expect(storedDraft()?.baseVersion).toBe(3);
    expect(storedDraft()?.topics[0].concepts[0].text).toBe('Filas. Columnas.');

    await act(async () => {
      globalThis.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(api.saveNotebook).toHaveBeenCalledTimes(2);
    expect(savedText(1)).toBe('Filas. Columnas.');
    expect(saveAnnouncement()).toHaveTextContent('Guardado');
    expect(storedDraft()).toBeNull();
  });

  it('keeps the draft when the page is hidden', async () => {
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'Filas.'));
    await renderPage();

    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    await user().type(screen.getByLabelText('Texto'), '!');
    act(() => {
      globalThis.dispatchEvent(new Event('pagehide'));
    });

    expect(storedDraft()?.topics[0].concepts[0].text).toBe('Filas.!');
  });

  it('recovers the changes left on this device and sends them', async () => {
    storeDraft(3, 'Filas y columnas.');
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'Filas.'));
    api.saveNotebook.mockResolvedValue({ ...notebook(4, ''), version: 4 });
    await renderPage();

    expect(
      screen.getByText('Recuperamos cambios que no se habían guardado. Los estamos guardando.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(api.saveNotebook.mock.calls[0][1].version).toBe(3);
    expect(savedText(0)).toBe('Filas y columnas.');
    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    expect(screen.getByLabelText('Texto')).toHaveValue('Filas y columnas.');
  });

  it('drops a draft the server already has', async () => {
    storeDraft(2, 'Filas.');
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'Filas.'));
    await renderPage();

    expect(screen.queryByText(/Recuperamos cambios/)).toBeNull();
    expect(storedDraft()).toBeNull();
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });

  it('asks which version to keep when the notebook changed elsewhere, and keeps these changes', async () => {
    storeDraft(2, 'Mi versión.');
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'La otra versión.'));
    api.saveNotebook.mockResolvedValue({ ...notebook(4, ''), version: 4 });
    await renderPage();

    const dialog = screen.getByRole('dialog', { name: 'Este cuaderno cambió en otro lugar' });
    expect(dialog).toHaveTextContent('Lo editaste en otra pestaña o en otro dispositivo.');
    await user().click(within(dialog).getByRole('button', { name: 'Conservar mis cambios' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(api.saveNotebook.mock.calls[0][1].version).toBe(3);
    expect(savedText(0)).toBe('Mi versión.');
  });

  it('shows the other version when chosen and forgets these changes', async () => {
    storeDraft(2, 'Mi versión.');
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'La otra versión.'));
    await renderPage();

    await user().click(screen.getByRole('button', { name: 'Usar la otra versión' }));
    await user().click(screen.getByRole('button', { name: 'Tablas' }));

    expect(screen.getByLabelText('Texto')).toHaveValue('La otra versión.');
    expect(storedDraft()).toBeNull();
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });

  it('asks which version to keep when a save meets changes made in another tab', async () => {
    api.getEditableNotebook
      .mockResolvedValueOnce(notebook(3, 'Filas.'))
      .mockResolvedValueOnce(notebook(4, 'Otra pestaña.'));
    api.saveNotebook.mockRejectedValueOnce(
      new ApiError({
        type: '/errors/conflict',
        title: 'Conflict',
        status: 409,
        code: 'notebook-changed',
      }),
    );
    await renderPage();

    await typeInTablas('!');

    expect(
      await screen.findByRole('dialog', { name: 'Este cuaderno cambió en otro lugar' }),
    ).toBeInTheDocument();
  });

  it('says the notebook no longer exists when it was deleted while editing', async () => {
    storeDraft(3, 'Filas y columnas.');
    api.getEditableNotebook.mockResolvedValue(notebook(3, 'Filas.'));
    api.saveNotebook.mockRejectedValue(
      new ApiError({ type: '/errors/not-found', title: 'Resource not found', status: 404 }),
    );
    await renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese cuaderno ya no existe.');
    expect(screen.getByRole('link', { name: 'Volver a mis cuadernos' })).toBeInTheDocument();
    expect(storedDraft()).toBeNull();
  });
});
