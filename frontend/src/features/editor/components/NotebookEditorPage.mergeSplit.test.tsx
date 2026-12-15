import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '@/core/http/session';
import { concept, topic } from '@/test/outlines';
import { renderWithProviders } from '@/test/renderWithProviders';
import { NotebookEditorPage } from './NotebookEditorPage';

const api = vi.hoisted(() => ({ getEditableNotebook: vi.fn(), saveNotebook: vi.fn() }));
vi.mock('../api/editorApi', () => api);

const databases = {
  id: 'n-1',
  title: 'Bases de datos',
  updatedAt: '2026-12-14T12:00:00Z',
  version: 3,
  characterCount: 52,
  topics: [
    {
      ...topic(
        't-1',
        {
          ...concept(
            'c-1',
            'Una tabla tiene filas y columnas. Las tablas se relacionan por llaves.',
          ),
          title: 'Tablas',
          spokenText: 'Una tabla tiene filas.',
        },
        { ...concept('c-3', 'Cada fila es única.'), title: 'Llaves' },
      ),
      title: 'Modelo relacional',
    },
  ],
};

interface SavedConcept {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly spokenText: string | null;
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function openEditor(notebook = databases) {
  api.getEditableNotebook.mockResolvedValue(notebook);
  renderWithProviders(
    <Routes>
      <Route path="/cuadernos/:notebookId" element={<NotebookEditorPage />} />
    </Routes>,
    { route: '/cuadernos/n-1' },
  );
  await screen.findByRole('heading', { level: 1, name: 'Bases de datos' });
}

function savedConcepts(): SavedConcept[] {
  const [, revision] = api.saveNotebook.mock.calls.at(-1) ?? [];
  return revision.topics[0].concepts;
}

describe('NotebookEditorPage merging and splitting', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setAccessToken({ value: 'token', expiresAt: Date.now() + 600_000, subject: 'ana' });
    api.saveNotebook.mockImplementation((_id, revision: { version: number }) =>
      Promise.resolve({ ...databases, version: revision.version + 1 }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
    setAccessToken(null);
    localStorage.clear();
  });

  it('merges a concept with the next one after confirming, saving at once', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Tablas»' }));
    await user().click(screen.getByRole('button', { name: 'Unir con el siguiente (Llaves)' }));
    const dialog = screen.getByRole('dialog', { name: '¿Unir con el siguiente?' });
    expect(dialog).toHaveTextContent('«Llaves» se agregará al final de «Tablas».');
    await user().click(within(dialog).getByRole('button', { name: 'Unir' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(savedConcepts()).toEqual([
      {
        id: 'c-1',
        title: 'Tablas',
        text: 'Una tabla tiene filas y columnas. Las tablas se relacionan por llaves.\n\nCada fila es única.',
        spokenText: 'Una tabla tiene filas.\n\nCada fila es única.',
      },
    ]);
    expect(screen.queryByRole('button', { name: 'Llaves' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mover «Tablas»' })).toHaveFocus();
  });

  it('does not offer to merge the last concept, and cancelling keeps both', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Llaves»' }));
    expect(screen.queryByRole('button', { name: /Unir con el siguiente/ })).not.toBeInTheDocument();
    await user().click(screen.getByRole('button', { name: 'Cerrar' }));

    await user().click(screen.getByRole('button', { name: 'Acciones de «Tablas»' }));
    await user().click(screen.getByRole('button', { name: 'Unir con el siguiente (Llaves)' }));
    await user().click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acciones de «Tablas»' })).toHaveFocus();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });
});
