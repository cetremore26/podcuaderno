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
  characterCount: 40,
  topics: [
    {
      ...topic(
        't-1',
        { ...concept('c-1', 'Una tabla tiene filas y columnas.'), title: 'Tablas' },
        { ...concept('c-3', 'Cada fila es única.'), title: 'Claves' },
      ),
      title: 'Modelo relacional',
    },
    {
      ...topic('t-2', { ...concept('c-2', 'Hola'), title: 'Primera forma normal' }),
      title: 'Normalización',
    },
  ],
};

interface SavedTopic {
  readonly id: string;
  readonly concepts: readonly { readonly id: string }[];
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function openEditor() {
  api.getEditableNotebook.mockResolvedValue(databases);
  renderWithProviders(
    <Routes>
      <Route path="/cuadernos/:notebookId" element={<NotebookEditorPage />} />
    </Routes>,
    { route: '/cuadernos/n-1' },
  );
  await screen.findByRole('heading', { level: 1, name: 'Bases de datos' });
}

/** The order of the last PUT, as "topic: concepts". */
function savedOrder() {
  const [, revision] = api.saveNotebook.mock.calls.at(-1) ?? [];
  return (revision.topics as SavedTopic[]).map(
    (saved) => `${saved.id}: ${saved.concepts.map((c) => c.id).join(' ')}`,
  );
}

/** The live region where dnd-kit says what happens while dragging. */
function dragAnnouncement() {
  return document.querySelector('[id^="DndLiveRegion"]');
}

async function conceptActions(title: string) {
  await user().click(screen.getByRole('button', { name: `Acciones de «${title}»` }));
  return screen.getByRole('dialog', { name: `Acciones de «${title}»` });
}

describe('NotebookEditorPage reordering', () => {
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

  it('explains how to move and gives every topic and concept a handle', async () => {
    await openEditor();

    expect(screen.getByText(/Mantén presionada/)).toHaveTextContent(
      'Toca un concepto para editarlo. Mantén presionada ⠿la manija para moverlo.',
    );
    expect(screen.getByRole('button', { name: 'Mover «Modelo relacional»' })).toHaveAttribute(
      'aria-roledescription',
      'elemento que se puede mover',
    );
    expect(screen.getByRole('button', { name: 'Mover «Tablas»' })).toHaveAttribute(
      'id',
      'concept-c-1-handle',
    );
  });

  it('moves a concept down and up with the buttons, saving at once', async () => {
    await openEditor();

    const first = await conceptActions('Tablas');
    expect(within(first).getByRole('button', { name: 'Subir' })).toBeDisabled();
    await user().click(within(first).getByRole('button', { name: 'Bajar' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(savedOrder()).toEqual(['t-1: c-3 c-1', 't-2: c-2']);
    expect(screen.getByRole('button', { name: 'Mover «Tablas»' })).toHaveFocus();
    const relational = screen.getByRole('region', { name: 'Modelo relacional' });
    expect(
      within(relational)
        .getAllByRole('button', { expanded: false })
        .map((button) => button.textContent),
    ).toEqual(['▸Claves', '▸Tablas']);

    const last = await conceptActions('Tablas');
    expect(within(last).getByRole('button', { name: 'Bajar' })).toBeDisabled();
    await user().click(within(last).getByRole('button', { name: 'Subir' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(2));
    expect(savedOrder()).toEqual(['t-1: c-1 c-3', 't-2: c-2']);
  });

  it('moves a concept to the end of another topic', async () => {
    await openEditor();

    const dialog = await conceptActions('Tablas');
    expect(within(dialog).getByLabelText('Mover a otro tema')).toHaveValue('t-2');
    await user().click(within(dialog).getByRole('button', { name: 'Mover' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(savedOrder()).toEqual(['t-1: c-3', 't-2: c-2 c-1']);
    expect(screen.getByRole('button', { name: 'Mover «Tablas»' })).toHaveFocus();
    expect(
      within(screen.getByRole('region', { name: 'Normalización' })).getByRole('button', {
        name: 'Tablas',
      }),
    ).toBeInTheDocument();
  });

  it('moves a topic with the buttons, saving at once', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Modelo relacional»' }));
    let dialog = screen.getByRole('dialog', { name: 'Acciones de «Modelo relacional»' });
    expect(within(dialog).getByRole('button', { name: 'Subir' })).toBeDisabled();
    await user().click(within(dialog).getByRole('button', { name: 'Bajar' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(savedOrder()).toEqual(['t-2: c-2', 't-1: c-1 c-3']);
    expect(screen.getByRole('button', { name: 'Mover «Modelo relacional»' })).toHaveFocus();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Normalización', 'Modelo relacional']);

    await user().click(screen.getByRole('button', { name: 'Acciones de «Modelo relacional»' }));
    dialog = screen.getByRole('dialog', { name: 'Acciones de «Modelo relacional»' });
    expect(within(dialog).getByRole('button', { name: 'Bajar' })).toBeDisabled();
    await user().click(within(dialog).getByRole('button', { name: 'Subir' }));

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(2));
    expect(savedOrder()).toEqual(['t-1: c-1 c-3', 't-2: c-2']);
  });

  it('picks up a topic with the keyboard and cancels with Escape, telling screen readers', async () => {
    await openEditor();

    act(() => screen.getByRole('button', { name: 'Mover «Normalización»' }).focus());
    await user().keyboard(' ');
    await waitFor(() => expect(dragAnnouncement()).toHaveTextContent(/^«Normalización» está en/));

    await user().keyboard('{Escape}');
    await waitFor(() => expect(dragAnnouncement()).toHaveTextContent('Cancelaste el movimiento.'));
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });

  it('moves a topic one place at a time with the arrows and drops it, saving at once', async () => {
    await openEditor();

    const handle = screen.getByRole('button', { name: 'Mover «Modelo relacional»' });
    act(() => handle.focus());
    await user().keyboard(' ');
    await waitFor(() =>
      expect(dragAnnouncement()).toHaveTextContent(
        '«Modelo relacional» está en la posición 1 de 2.',
      ),
    );
    await user().keyboard('{ArrowRight}{ArrowDown}');
    await waitFor(() =>
      expect(dragAnnouncement()).toHaveTextContent(
        '«Modelo relacional» está en la posición 2 de 2.',
      ),
    );
    await user().keyboard('{ArrowDown} ');

    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(savedOrder()).toEqual(['t-2: c-2', 't-1: c-1 c-3']);
    expect(dragAnnouncement()).toHaveTextContent('Soltaste «Modelo relacional» en la posición 2.');
    expect(screen.getByRole('button', { name: 'Mover «Modelo relacional»' })).toHaveFocus();
  });
});
