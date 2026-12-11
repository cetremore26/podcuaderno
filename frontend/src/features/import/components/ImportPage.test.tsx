import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ImportPage } from './ImportPage';

const api = vi.hoisted(() => ({ importText: vi.fn(), importFile: vi.fn() }));
vi.mock('../api/importApi', () => api);

const preview = {
  suggestedTitle: 'Apuntes bases de datos',
  structure: 'HEADINGS',
  topicCount: 3,
  conceptCount: 5,
  characterCount: 214,
  omitted: [],
  topics: [],
};

function renderPage() {
  renderWithProviders(<ImportPage />, { route: '/cuadernos/importar' });
}

// The browser filters by "accept" in its file picker; the tests send any file to check our own validation.
function user() {
  return userEvent.setup({ applyAccept: false });
}

async function chooseFileMode(events: ReturnType<typeof user>) {
  await events.click(screen.getByRole('radio', { name: 'Subir archivo' }));
}

describe('ImportPage', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('previews pasted notes when the button is pressed with Enter', async () => {
    api.importText.mockResolvedValue(preview);
    renderPage();
    const events = user();

    expect(screen.getByRole('heading', { level: 1, name: 'Importar apuntes' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Pegar texto' })).toBeChecked();
    await events.type(screen.getByLabelText('Tus apuntes'), '# Modelo relacional');
    expect(screen.getByText('19 de 200.000 caracteres')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Ver vista previa' }).focus();
    await events.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: 'Revisa tus apuntes' })).toBeVisible();
    expect(screen.getByText('3 temas · 5 conceptos · 214 caracteres')).toBeInTheDocument();
    expect(api.importText.mock.calls[0][0]).toBe('# Modelo relacional');
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it('asks for the notes before calling the server', async () => {
    renderPage();

    await user().click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByText('Pega tus apuntes para continuar.')).toBeInTheDocument();
    expect(screen.getByLabelText('Tus apuntes')).toHaveAttribute('aria-invalid', 'true');
    expect(api.importText).not.toHaveBeenCalled();
  });

  it('switches to uploading a file with the arrow keys and sends the file', async () => {
    api.importFile.mockResolvedValue(preview);
    renderPage();
    const events = user();

    await events.tab(); // "Mis cuadernos"
    await events.tab(); // the checked radio
    expect(screen.getByRole('radio', { name: 'Pegar texto' })).toHaveFocus();
    await events.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Subir archivo' })).toBeChecked();
    const file = new File(['# Tema'], 'clase-3.md', { type: 'text/markdown' });
    await events.upload(screen.getByLabelText('Archivo'), file);
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByRole('heading', { name: 'Revisa tus apuntes' })).toBeVisible();
    expect(api.importFile.mock.calls[0][0]).toBe(file);
  });

  it('rejects a file type that cannot be imported without calling the server', async () => {
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['%PDF'], 'clase-3.pdf'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(
      await screen.findByText('Por ahora solo puedes subir archivos .txt o .md.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Archivo')).toHaveAccessibleDescription(
      '.txt o .md, hasta 5 MB Por ahora solo puedes subir archivos .txt o .md.',
    );
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it('rejects a file over 5 MB without calling the server', async () => {
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(
      screen.getByLabelText('Archivo'),
      new File([new Uint8Array(6 * 1024 * 1024)], 'a.md'),
    );
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByText('El archivo pesa 6 MB. El límite es 5 MB.')).toBeInTheDocument();
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it('asks to choose a file when none was chosen', async () => {
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByText('Elige un archivo para continuar.')).toBeInTheDocument();
  });

  it('shows the reason above the form when the server rejects the notes', async () => {
    let reject: (error: unknown) => void = () => undefined;
    api.importText.mockReturnValue(
      new Promise((_resolve, rejectPromise) => {
        reject = rejectPromise;
      }),
    );
    renderPage();
    const events = user();

    await events.type(screen.getByLabelText('Tus apuntes'), 'Texto');
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));
    expect(await screen.findByRole('button', { name: 'Leyendo tus apuntes…' })).toBeDisabled();
    reject(
      new ApiError({
        type: '/errors/business-rule',
        title: 'Business rule violated',
        status: 422,
        code: 'text-too-long',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tus apuntes superan el límite de 200.000 caracteres. Divídelos en dos cuadernos.',
    );
    expect(screen.getByRole('button', { name: 'Ver vista previa' })).toBeEnabled();
  });
});
