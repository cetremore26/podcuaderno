import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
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

/** Opens a concept and puts the cursor of its text at that offset. */
async function putCursor(title: string, offset: number) {
  if (screen.getByRole('button', { name: title }).getAttribute('aria-expanded') === 'false') {
    await user().click(screen.getByRole('button', { name: title }));
  }
  const text = screen.getByLabelText<HTMLTextAreaElement>('Texto');
  act(() => text.setSelectionRange(offset, offset));
  fireEvent.keyUp(text);
  return screen.getByRole('button', { name: 'Dividir aquí' });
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

  it('splits a concept at the cursor with the proposed name, keeping the text for audio in the first one', async () => {
    await openEditor();

    const button = await putCursor('Tablas', 33);
    expect(button).toHaveAccessibleDescription('Pon el cursor donde quieres dividir el concepto.');
    await user().click(button);
    const dialog = screen.getByRole('dialog', { name: 'Dividir «Tablas»' });
    expect(within(dialog).getByLabelText('Nombre del concepto nuevo')).toHaveValue(
      'Las tablas se relacionan por llaves',
    );
    expect(dialog).toHaveTextContent('El texto para audio se queda en «Tablas». Revísalo.');
    await user().click(within(dialog).getByRole('button', { name: 'Dividir' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    const [first, created, last] = savedConcepts();
    expect(first).toEqual({
      id: 'c-1',
      title: 'Tablas',
      text: 'Una tabla tiene filas y columnas.',
      spokenText: 'Una tabla tiene filas.',
    });
    expect(created).toMatchObject({
      title: 'Las tablas se relacionan por llaves',
      text: 'Las tablas se relacionan por llaves.',
      spokenText: null,
    });
    expect(last.id).toBe('c-3');
    expect(
      screen.getByRole('button', { name: 'Las tablas se relacionan por llaves' }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(document.activeElement).toHaveValue('Las tablas se relacionan por llaves.');
  });

  it('cannot split at the start or the end of the text, and asks for a name', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Llaves' }));
    expect(screen.getByRole('button', { name: 'Dividir aquí' })).toBeDisabled();
    expect(await putCursor('Llaves', 0)).toBeDisabled();
    expect(await putCursor('Llaves', 19)).toBeDisabled();

    await user().click(await putCursor('Llaves', 5));
    const dialog = screen.getByRole('dialog', { name: 'Dividir «Llaves»' });
    expect(dialog).not.toHaveTextContent('El texto para audio');
    await user().clear(within(dialog).getByLabelText('Nombre del concepto nuevo'));
    await user().click(within(dialog).getByRole('button', { name: 'Dividir' }));
    expect(within(dialog).getByText('Escribe un nombre.')).toBeInTheDocument();

    await user().click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Dividir aquí' })).toHaveFocus();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });
});
