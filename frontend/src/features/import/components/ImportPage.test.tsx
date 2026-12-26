import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { LocationProbe } from '@/test/LocationProbe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ImportPage } from './ImportPage';

const api = vi.hoisted(() => ({ importText: vi.fn(), importFile: vi.fn() }));
vi.mock('../api/importApi', () => api);

const notebooksApi = vi.hoisted(() => ({
  listNotebooks: vi.fn(),
  createNotebook: vi.fn(),
  renameNotebook: vi.fn(),
  deleteNotebook: vi.fn(),
}));
vi.mock('@/features/notebooks/api/notebooksApi', () => notebooksApi);

const preview = {
  suggestedTitle: 'Apuntes bases de datos',
  structure: 'HEADINGS',
  topicCount: 3,
  conceptCount: 5,
  characterCount: 214,
  omitted: [],
  topics: [],
};

const headingsPreview = {
  suggestedTitle: 'Apuntes bases de datos',
  structure: 'HEADINGS',
  topicCount: 2,
  conceptCount: 3,
  characterCount: 214,
  omitted: [{ kind: 'CODE_BLOCK', count: 1 }],
  topics: [
    {
      title: 'Modelo relacional',
      concepts: [
        { title: 'Tablas', text: 'Una tabla tiene filas y columnas.' },
        { title: 'Llaves', text: '' },
      ],
    },
    {
      title: 'Normalización',
      concepts: [{ title: 'Primera forma normal', text: 'Cada celda guarda un solo valor.' }],
    },
  ],
};

const paragraphsPreview = {
  ...headingsPreview,
  suggestedTitle: 'Mis apuntes',
  structure: 'PARAGRAPHS',
  topicCount: 1,
  conceptCount: 1,
  omitted: [],
  topics: [
    {
      title: 'Mis apuntes',
      concepts: [{ title: 'La normalización es un proceso que', text: 'La normalización…' }],
    },
  ],
};

function renderPage() {
  renderWithProviders(
    <Routes>
      <Route path="/cuadernos/importar" element={<ImportPage />} />
      <Route path="/cuadernos/:notebookId" element={<LocationProbe />} />
    </Routes>,
    { route: '/cuadernos/importar' },
  );
}

async function previewPastedNotes(events: ReturnType<typeof user>, notes = '# Modelo relacional') {
  await events.type(screen.getByLabelText('Tus apuntes'), notes);
  await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));
  return screen.findByRole('heading', { level: 1, name: 'Revisa tus apuntes' });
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
      await screen.findByText('Por ahora solo puedes subir archivos .txt, .md o .docx.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Archivo')).toHaveAccessibleDescription(
      '.txt, .md o .docx, hasta 5 MB Por ahora solo puedes subir archivos .txt, .md o .docx.',
    );
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it('asks to save an old Word file as .docx without calling the server', async () => {
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['DOC'], 'clase-3.doc'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(
      await screen.findByText(
        '«clase-3.doc» es un Word antiguo. Ábrelo en Word y guárdalo como .docx.',
      ),
    ).toBeInTheDocument();
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it('accepts Word files in the file picker, also from the iPhone files app', async () => {
    renderPage();

    await chooseFileMode(user());

    const accept = screen.getByLabelText('Archivo').getAttribute('accept') ?? '';
    expect(accept.split(',')).toEqual(
      expect.arrayContaining([
        '.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ]),
    );
    expect(screen.getByText(/sube un archivo \.txt, \.md o \.docx \(Word\)/)).toBeInTheDocument();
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

  it('explains why a Word file could not be read', async () => {
    api.importFile.mockRejectedValue(
      new ApiError({
        type: '/errors/business-rule',
        title: 'Business rule violated',
        status: 422,
        code: 'unreadable-file',
      }),
    );
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['x'], 'clase-3.docx'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos leer el archivo de Word. Ábrelo en Word y guárdalo de nuevo como .docx.',
    );
  });

  it('asks to remove the password of a protected Word file', async () => {
    api.importFile.mockRejectedValue(
      new ApiError({
        type: '/errors/business-rule',
        title: 'Business rule violated',
        status: 422,
        code: 'protected-file',
      }),
    );
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['x'], 'clase-3.docx'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El documento tiene contraseña. Quítala en Word (Archivo > Información > Proteger documento) y vuelve a subirlo.',
    );
  });

  it('shows the detected topics and concepts with the title to confirm', async () => {
    api.importText.mockResolvedValue(headingsPreview);
    renderPage();

    const heading = await previewPastedNotes(user());

    expect(heading).toHaveFocus();
    expect(document.title).toBe('Revisa tus apuntes · Podcuaderno');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Usamos tus títulos: # para los temas y ## para los conceptos.',
    );
    expect(screen.getByText('2 temas · 3 conceptos · 214 caracteres')).toBeInTheDocument();
    expect(
      screen.getByText('No incluimos 1 bloque de código porque no se puede escuchar.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre del cuaderno')).toHaveValue('Apuntes bases de datos');
    expect(screen.getAllByRole('heading', { level: 2 }).map((topic) => topic.textContent)).toEqual([
      'Modelo relacional',
      'Normalización',
    ]);
    const topic = screen.getByRole('region', { name: 'Modelo relacional' });
    expect(within(topic).getByText('Tablas')).toBeInTheDocument();
    expect(within(topic).getByText('(sin texto)')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Importar apuntes' })).toBeNull();
  });

  it('explains the Word styles it used and the Word elements it left out', async () => {
    api.importFile.mockResolvedValue({
      ...headingsPreview,
      suggestedTitle: 'Bases de datos',
      omitted: [
        { kind: 'TABLE', count: 2 },
        { kind: 'IMAGE', count: 3 },
        { kind: 'TABLE_OF_CONTENTS', count: 1 },
      ],
    });
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['PK'], 'clase-3.docx'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(await screen.findByRole('heading', { name: 'Revisa tus apuntes' })).toBeVisible();
    expect(
      screen.getByText(
        'Usamos los estilos de tu Word: Título 1 para los temas y Título 2 para los conceptos.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'No incluimos 2 tablas, 3 imágenes y 1 índice porque no se pueden escuchar. Si una tabla tiene algo importante, escríbelo en el editor.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre del cuaderno')).toHaveValue('Bases de datos');
  });

  it('explains the paragraph structure of a Word file without heading styles', async () => {
    api.importFile.mockResolvedValue(paragraphsPreview);
    renderPage();
    const events = user();

    await chooseFileMode(events);
    await events.upload(screen.getByLabelText('Archivo'), new File(['PK'], 'clase-3.docx'));
    await events.click(screen.getByRole('button', { name: 'Ver vista previa' }));

    expect(
      await screen.findByText(
        'Tu documento no usa los estilos Título 1 y Título 2. Creamos un tema con un concepto por párrafo, y cada uno lleva sus primeras 6 palabras como título.',
      ),
    ).toBeInTheDocument();
  });

  it('explains the paragraph structure of notes without headings (HU-09)', async () => {
    api.importText.mockResolvedValue(paragraphsPreview);
    renderPage();

    await previewPastedNotes(user(), 'La normalización es un proceso que ordena los datos.');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Tus apuntes no tienen títulos. Creamos un tema con un concepto por párrafo, y cada uno lleva sus primeras 6 palabras como título.',
    );
    expect(screen.getByLabelText('Nombre del cuaderno')).toHaveValue('Mis apuntes');
    expect(screen.getByText('La normalización es un proceso que')).toBeInTheDocument();
  });

  it('asks for a name before saving', async () => {
    api.importText.mockResolvedValue(headingsPreview);
    renderPage();
    const events = user();
    await previewPastedNotes(events);

    await events.clear(screen.getByLabelText('Nombre del cuaderno'));
    await events.click(screen.getByRole('button', { name: 'Guardar cuaderno' }));

    expect(await screen.findByText('Escribe un nombre.')).toBeInTheDocument();
    expect(notebooksApi.createNotebook).not.toHaveBeenCalled();
  });

  it('saves the notebook with the edited title and the detected topics, then opens it', async () => {
    api.importText.mockResolvedValue(headingsPreview);
    notebooksApi.createNotebook.mockResolvedValue({
      id: 'n-7',
      title: 'Bases de datos',
      updatedAt: '2026-12-14T12:00:00Z',
    });
    renderPage();
    const events = user();
    await previewPastedNotes(events);

    const title = screen.getByLabelText('Nombre del cuaderno');
    await events.clear(title);
    await events.type(title, ' Bases de datos ');
    await events.click(screen.getByRole('button', { name: 'Guardar cuaderno' }));

    expect(await screen.findByTestId('location')).toHaveTextContent('/cuadernos/n-7');
    expect(notebooksApi.createNotebook.mock.calls[0][0]).toEqual({
      title: 'Bases de datos',
      topics: headingsPreview.topics,
    });
  });

  it('goes back to the notes without losing what was pasted', async () => {
    api.importText.mockResolvedValue(headingsPreview);
    renderPage();
    const events = user();
    await previewPastedNotes(events, '# Modelo relacional');

    await events.click(screen.getByRole('button', { name: 'Volver a mis apuntes' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Importar apuntes' })).toHaveFocus();
    expect(screen.getByLabelText('Tus apuntes')).toHaveValue('# Modelo relacional');
    expect(screen.queryByRole('heading', { name: 'Revisa tus apuntes' })).toBeNull();
  });

  it('explains when the notebook is over the limits on saving', async () => {
    api.importText.mockResolvedValue(headingsPreview);
    notebooksApi.createNotebook.mockRejectedValue(
      new ApiError({
        type: '/errors/business-rule',
        title: 'Business rule violated',
        status: 422,
        code: 'notebook-too-long',
      }),
    );
    renderPage();
    const events = user();
    await previewPastedNotes(events);

    await events.click(screen.getByRole('button', { name: 'Guardar cuaderno' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tus apuntes superan el límite de 200.000 caracteres. Divídelos en dos cuadernos.',
    );
    expect(screen.getByRole('button', { name: 'Guardar cuaderno' })).toBeEnabled();
  });
});
