import { act, fireEvent, screen, within } from '@testing-library/react';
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
  characterCount: 55,
  topics: [
    {
      ...topic(
        't-1',
        { ...concept('c-1', 'Una tabla tiene filas y columnas.'), title: 'Tablas' },
        {
          ...concept('c-2', 'SQL usa llaves.'),
          title: 'Llaves',
          spokenText: 'Ese cu ele usa llaves.',
        },
      ),
      title: 'Modelo relacional',
    },
  ],
};

interface SavedConcept {
  readonly text: string;
  readonly spokenText: string | null;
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

function concepts() {
  return screen.getAllByRole('listitem');
}

function lastSavedConcepts(): SavedConcept[] {
  const [, revision] = api.saveNotebook.mock.calls.at(-1) ?? [];
  return revision.topics[0].concepts;
}

async function saveTyping() {
  await act(() => vi.advanceTimersByTimeAsync(1_000));
}

describe('NotebookEditorPage text for audio', () => {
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

  it('marks the closed concepts that have one and counts what is listened to', async () => {
    await openEditor();

    expect(within(concepts()[0]).queryByText('con texto para audio')).not.toBeInTheDocument();
    expect(within(concepts()[1]).getByText('con texto para audio')).toBeInTheDocument();
    expect(
      screen.getByText(
        '1 tema · 2 conceptos · 48 de 200.000 caracteres · Para escuchar: 55 de 200.000',
      ),
    ).toBeInTheDocument();
  });

  it('saves the text for audio without touching the text', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    const summary = screen.getByText('Texto para audio (opcional)');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    await user().click(summary);
    const field = screen.getByLabelText('Texto para audio');
    expect(field).toHaveAccessibleDescription(/Si lo dejas vacío, se escucha el texto de arriba\./);
    await user().type(field, 'Una tabla.');
    await saveTyping();

    expect(lastSavedConcepts()[0]).toMatchObject({
      text: 'Una tabla tiene filas y columnas.',
      spokenText: 'Una tabla.',
    });
    expect(screen.getByText(/Para escuchar: 32 de 200\.000/)).toBeInTheDocument();
  });

  it('removes the text for audio with the button or by leaving it blank', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Llaves' }));
    expect(screen.getByText('Texto para audio (opcional)').closest('details')).toHaveAttribute(
      'open',
    );
    const field = screen.getByLabelText('Texto para audio');
    expect(field).toHaveValue('Ese cu ele usa llaves.');
    await user().clear(field);
    await user().type(field, '   ');
    await saveTyping();
    expect(lastSavedConcepts()[1]).toEqual(expect.objectContaining({ spokenText: null }));

    await user().type(field, 'Ese cu ele.');
    await saveTyping();
    expect(lastSavedConcepts()[1]).toEqual(expect.objectContaining({ spokenText: 'Ese cu ele.' }));

    await user().click(screen.getByRole('button', { name: 'Quitar texto para audio' }));
    await saveTyping();
    expect(lastSavedConcepts()[1]).toEqual({
      id: 'c-2',
      title: 'Llaves',
      text: 'SQL usa llaves.',
      spokenText: null,
    });
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(
      screen.queryByRole('button', { name: 'Quitar texto para audio' }),
    ).not.toBeInTheDocument();
  });

  it('does not save when what is listened to goes over 200 000 characters', async () => {
    await openEditor();

    await user().click(screen.getByRole('button', { name: 'Tablas' }));
    await user().click(screen.getByText('Texto para audio (opcional)'));
    fireEvent.change(screen.getByLabelText('Texto para audio'), {
      target: { value: 'a'.repeat(200_000) },
    });
    await saveTyping();

    expect(api.saveNotebook).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        'Este cuaderno superó el límite de 200.000 caracteres. Borra texto para poder guardar.',
        { selector: 'p' },
      ),
    ).toBeInTheDocument();
  });
});
