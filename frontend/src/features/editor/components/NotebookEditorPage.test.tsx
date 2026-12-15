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

const databases = {
  id: 'n-1',
  title: 'Bases de datos',
  updatedAt: '2026-12-14T12:00:00Z',
  version: 3,
  characterCount: 40,
  topics: [
    {
      ...topic('t-1', { ...concept('c-1', 'Una tabla tiene filas y columnas.'), title: 'Tablas' }),
      title: 'Modelo relacional',
    },
    {
      ...topic('t-2', { ...concept('c-2', 'Hola'), title: 'Primera forma normal' }),
      title: 'Normalización',
    },
  ],
};

function renderPage(route = '/cuadernos/n-1') {
  return renderWithProviders(
    <Routes>
      <Route path="/cuadernos/:notebookId" element={<NotebookEditorPage />} />
    </Routes>,
    { route },
  );
}

function user() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function openEditor() {
  api.getEditableNotebook.mockResolvedValue(databases);
  renderPage();
  await screen.findByRole('heading', { level: 1, name: 'Bases de datos' });
}

function lastSaved() {
  const [id, revision] = api.saveNotebook.mock.calls.at(-1) ?? [];
  return { id, revision };
}

describe('NotebookEditorPage', () => {
  beforeEach(() => {
    // An editor closed by the previous test may have kept its unsaved changes as a draft.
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

  it('shows the topics and concepts with the counters and the save status', async () => {
    api.getEditableNotebook.mockResolvedValue(databases);
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu cuaderno…');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bases de datos' }),
    ).toBeInTheDocument();
    expect(api.getEditableNotebook).toHaveBeenCalledWith('n-1');
    expect(
      screen.getByText('2 temas · 2 conceptos · 37 de 200.000 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('Guardado')).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Modelo relacional', 'Normalización']);
    const firstTopic = screen.getByRole('region', { name: 'Modelo relacional' });
    expect(within(firstTopic).getByRole('button', { name: 'Tablas' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('link', { name: 'Mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
    expect(document.title).toBe('Bases de datos · Podcuaderno');
  });

  it('saves the text one second after typing stops', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    expect(screen.getByRole('button', { name: 'Tablas' })).toHaveAttribute('aria-expanded', 'true');
    const text = screen.getByLabelText('Texto');
    expect(text).toHaveValue('Una tabla tiene filas y columnas.');
    expect(text).toHaveAccessibleDescription('33 caracteres');
    await user().type(text, ' Y llaves.');
    expect(screen.getByText('Guardando…')).toBeInTheDocument();
    expect(api.saveNotebook).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(1_000));

    expect(api.saveNotebook).toHaveBeenCalledTimes(1);
    const { id, revision } = lastSaved();
    expect(id).toBe('n-1');
    expect(revision.version).toBe(3);
    expect(revision.topics[0].concepts[0].text).toBe('Una tabla tiene filas y columnas. Y llaves.');
    expect(await screen.findByText('Guardado')).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it('does not save an empty title and says why', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    await user().clear(screen.getByLabelText('Título'));
    await act(() => vi.advanceTimersByTimeAsync(1_000));

    expect(screen.getByText('Escribe un título.')).toBeInTheDocument();
    expect(
      screen.getByText('Corrige el error marcado para guardar.', { selector: 'p' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Corrige el error marcado para guardar.', { selector: '[role=status]' }),
    ).toBeInTheDocument();
    expect(api.saveNotebook).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '(sin título)' })).toBeInTheDocument();
  });

  it('adds a concept, opens it and puts the focus on its title', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Agregar concepto en «Normalización»' }));

    const title = screen.getByLabelText('Título');
    expect(title).toHaveValue('Concepto sin título');
    expect(title).toHaveFocus();
    await waitFor(() => expect(api.saveNotebook).toHaveBeenCalledTimes(1));
    expect(lastSaved().revision.topics[1].concepts.map((c: { title: string }) => c.title)).toEqual([
      'Primera forma normal',
      'Concepto sin título',
    ]);
  });

  it('adds a topic at the end with the focus on its heading', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Agregar tema' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Tema sin título' })).toHaveFocus();
    await waitFor(() => expect(lastSaved().revision?.topics).toHaveLength(3));
  });

  it('deletes an empty concept at once and asks before deleting one with text', async () => {
    api.getEditableNotebook.mockResolvedValue({
      ...databases,
      topics: [
        { ...databases.topics[0], concepts: [...databases.topics[0].concepts, concept('c-9')] },
      ],
    });
    renderPage();
    await screen.findByRole('heading', { level: 1 });

    await user().click(screen.getByRole('button', { name: 'Acciones de «Título c-9»' }));
    await user().click(screen.getByRole('button', { name: 'Eliminar concepto' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Título c-9' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Agregar concepto en «Modelo relacional»' }),
    ).toBeInTheDocument();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Tablas»' }));
    await user().click(screen.getByRole('button', { name: 'Eliminar concepto' }));
    const confirm = screen.getByRole('dialog', { name: '¿Eliminar «Tablas»?' });
    expect(confirm).toHaveTextContent('Se borra su texto. No se puede deshacer.');
    await user().click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Tablas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acciones de «Tablas»' })).toHaveFocus();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Tablas»' }));
    await user().click(screen.getByRole('button', { name: 'Eliminar concepto' }));
    await user().click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }),
    );
    expect(screen.queryByRole('button', { name: 'Tablas' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Agregar concepto en «Modelo relacional»' }),
    ).toHaveFocus();
    await waitFor(() => expect(lastSaved().revision?.topics[0].concepts).toEqual([]));
  });

  it('renames a topic after validating the name', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Normalización»' }));
    await user().click(screen.getByRole('button', { name: 'Cambiar nombre' }));
    const dialog = screen.getByRole('dialog', { name: 'Cambiar nombre' });
    const name = within(dialog).getByLabelText('Nombre del tema');
    expect(name).toHaveValue('Normalización');
    await user().clear(name);
    await user().click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await within(dialog).findByText('Escribe un nombre.')).toBeInTheDocument();

    await user().type(name, '  Formas normales ');
    await user().click(within(dialog).getByRole('button', { name: 'Guardar' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Formas normales' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Acciones de «Formas normales»' })).toHaveFocus(),
    );
    await waitFor(() => expect(lastSaved().revision?.topics[1].title).toBe('Formas normales'));
  });

  it('asks before deleting a topic with its concepts', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Modelo relacional»' }));
    await user().click(screen.getByRole('button', { name: 'Eliminar tema' }));
    const confirm = screen.getByRole('dialog', { name: '¿Eliminar «Modelo relacional»?' });
    expect(confirm).toHaveTextContent('Se borra su concepto con su texto. No se puede deshacer.');
    await user().click(within(confirm).getByRole('button', { name: 'Eliminar' }));

    expect(screen.queryByRole('heading', { name: 'Modelo relacional' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Normalización' })).toHaveFocus();
    await waitFor(() => expect(lastSaved().revision?.topics).toHaveLength(1));
  });

  it('closes the actions with "Cerrar" and returns the focus to the button that opened them', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Modelo relacional»' }));
    await user().click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Acciones de «Modelo relacional»' })).toHaveFocus();

    await user().click(screen.getByRole('button', { name: 'Acciones de «Tablas»' }));
    await user().click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.getByRole('button', { name: 'Acciones de «Tablas»' })).toHaveFocus();
    expect(api.saveNotebook).not.toHaveBeenCalled();
  });

  it('invites to add the first topic of an empty notebook', async () => {
    api.getEditableNotebook.mockResolvedValue({ ...databases, characterCount: 0, topics: [] });
    renderPage();

    expect(await screen.findByText('Este cuaderno todavía no tiene temas.')).toBeInTheDocument();
    expect(screen.getByText('0 temas · 0 conceptos · 0 de 200.000 caracteres')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar tema' })).toBeEnabled();
  });

  it('says the notebook no longer exists, with a way back', async () => {
    api.getEditableNotebook.mockRejectedValue(
      new ApiError({ type: '/errors/not-found', title: 'Resource not found', status: 404 }),
    );
    renderPage('/cuadernos/n-9');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese cuaderno ya no existe.');
    expect(screen.getByRole('link', { name: 'Volver a mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
    expect(api.getEditableNotebook).toHaveBeenCalledTimes(1);
  });

  it('offers to retry when the notebook cannot be loaded', async () => {
    api.getEditableNotebook
      .mockRejectedValueOnce(
        new ApiError({ type: '/errors/validation', title: 'Invalid request', status: 400 }),
      )
      .mockResolvedValueOnce(databases);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu cuaderno.');
    await user().click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bases de datos' }),
    ).toBeInTheDocument();
  });
});
