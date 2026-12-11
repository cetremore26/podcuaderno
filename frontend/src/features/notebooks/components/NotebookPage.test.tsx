import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { renderWithProviders } from '@/test/renderWithProviders';
import { NotebookPage } from './NotebookPage';

const api = vi.hoisted(() => ({
  listNotebooks: vi.fn(),
  getNotebook: vi.fn(),
  createNotebook: vi.fn(),
  renameNotebook: vi.fn(),
  deleteNotebook: vi.fn(),
}));
vi.mock('../api/notebooksApi', () => api);

const databases = {
  id: 'n-1',
  title: 'Bases de datos',
  updatedAt: '2026-12-14T12:00:00Z',
  characterCount: 214,
  topics: [
    {
      id: 't-1',
      title: 'Modelo relacional',
      concepts: [
        { id: 'c-1', title: 'Tablas', text: 'Una tabla tiene filas y columnas.' },
        { id: 'c-2', title: 'Llaves', text: '' },
      ],
    },
    { id: 't-2', title: 'Normalización', concepts: [] },
  ],
};

function renderPage(route = '/cuadernos/n-1') {
  renderWithProviders(
    <Routes>
      <Route path="/cuadernos/:notebookId" element={<NotebookPage />} />
    </Routes>,
    { route },
  );
}

describe('NotebookPage', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('shows the topics and concepts in order, read only', async () => {
    api.getNotebook.mockResolvedValue(databases);
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu cuaderno…');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bases de datos' }),
    ).toBeInTheDocument();
    expect(api.getNotebook.mock.calls[0][0]).toBe('n-1');
    expect(screen.getByText('2 temas · 2 conceptos · 214 caracteres')).toBeInTheDocument();
    expect(screen.getByText('Pronto podrás editar y escuchar este cuaderno.')).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Modelo relacional', 'Normalización']);
    const topic = screen.getByRole('region', { name: 'Modelo relacional' });
    expect(
      within(topic)
        .getAllByRole('group')
        .map((concept) => concept.firstChild?.textContent),
    ).toEqual(['Tablas', 'Llaves']);
    expect(within(topic).getByText('(sin texto)')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Normalización' })).getByText('(sin conceptos)'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
    expect(document.title).toBe('Bases de datos · Podcuaderno');
  });

  it('reaches each concept with Tab and opens it to show its text', async () => {
    api.getNotebook.mockResolvedValue(databases);
    renderPage();

    const text = await screen.findByText('Una tabla tiene filas y columnas.');
    expect(text).not.toBeVisible();
    await userEvent.tab(); // "Mis cuadernos"
    await userEvent.tab();
    expect(screen.getByText('Tablas')).toHaveFocus();
    // Browsers turn Enter or Space on a <summary> into a click; jsdom does not, so the test clicks it.
    await userEvent.click(screen.getByText('Tablas'));

    expect(text).toBeVisible();
  });

  it('says the notebook no longer exists, with a way back', async () => {
    api.getNotebook.mockRejectedValue(
      new ApiError({ type: '/errors/not-found', title: 'Resource not found', status: 404 }),
    );
    renderPage('/cuadernos/n-9');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese cuaderno ya no existe.');
    expect(screen.getByRole('link', { name: 'Volver a mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
    expect(api.getNotebook).toHaveBeenCalledTimes(1);
  });

  it('explains that an empty notebook has no topics yet', async () => {
    api.getNotebook.mockResolvedValue({ ...databases, characterCount: 0, topics: [] });
    renderPage();

    expect(
      await screen.findByText('Este cuaderno todavía no tiene temas. Pronto podrás agregarlos.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('offers to retry when the notebook cannot be loaded', async () => {
    api.getNotebook
      .mockRejectedValueOnce(
        new ApiError({ type: '/errors/validation', title: 'Invalid request', status: 400 }),
      )
      .mockResolvedValueOnce(databases);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu cuaderno.');
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bases de datos' }),
    ).toBeInTheDocument();
  });
});
