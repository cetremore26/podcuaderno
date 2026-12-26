import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpeechSegment } from '@/core/audio/script/types';
import type { PlannedSegment } from '@/core/audio/services/GenerateNotebookSpeech';
import { ApiError } from '@/core/http/apiError';
import type { GenerationPhase } from '../hooks/useSpeechGeneration';
import type { SavedNotebook } from '../model/types';
import { NotebookAudioPage } from './NotebookAudioPage';

const MEBIBYTE = 2 ** 20;

interface Generation {
  phase: GenerationPhase;
  threads: number | null;
  announcement: string;
  generated: ReadonlySet<string>;
  resumedWith: number | null;
}

const mocks = vi.hoisted(() => ({
  saved: vi.fn(),
  status: vi.fn(),
  generation: { current: null as unknown as Generation },
  start: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
  deleteAudio: vi.fn(),
  supported: { value: true },
  voice: { value: 'supertonic-f3' },
}));

vi.mock('../hooks/useSavedNotebook', () => ({ useSavedNotebook: mocks.saved }));
vi.mock('../hooks/useAudioStatus', () => ({
  useAudioStatus: (notebook: SavedNotebook, subject: string) => ({
    script: { notebookId: notebook.id, segments: [], skipped: [] },
    location: { subject, notebookId: notebook.id },
    query: { ...mocks.status(), refetch: mocks.refetch },
  }),
}));
vi.mock('../hooks/useSpeechGeneration', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/useSpeechGeneration')>()),
  useSpeechGeneration: () => ({
    ...mocks.generation.current,
    start: mocks.start,
    pause: mocks.pause,
    resume: mocks.resume,
    reset: mocks.reset,
  }),
}));
vi.mock('../hooks/useAudioDevice', () => ({
  useVoiceProfile: () => ({
    settings: { voice: mocks.voice.value, speed: 1 },
    attribution: 'Voz: Supertonic 2.',
  }),
  useDeleteNotebookAudio: () => mocks.deleteAudio,
}));
vi.mock('../hooks/useWakeLock', () => ({ useWakeLock: vi.fn() }));
vi.mock('../hooks/useConceptAudio', () => ({
  useConceptAudio: (_location: unknown, key: string | null) => (key ? `blob:${key}` : null),
}));
vi.mock('@/core/audio/client/storageInfo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/audio/client/storageInfo')>()),
  canGenerateSpeech: () => mocks.supported.value,
}));
vi.mock('@/features/auth', () => ({ useSession: () => ({ subject: 'u-1' }) }));

const notebook: SavedNotebook = {
  id: 'n-1',
  title: 'Bases de datos',
  updatedAt: '2026-12-01T10:00:00Z',
  topics: [
    {
      id: 't-1',
      title: 'Modelo relacional',
      concepts: [
        { id: 'c-1', title: 'Tabla', text: 'Filas y columnas.', spokenText: null },
        { id: 'c-2', title: 'Llave', text: 'Identifica una fila.', spokenText: null },
        { id: 'c-3', title: 'Vacío', text: '', spokenText: null },
      ],
    },
  ],
};

function segment(conceptId: string | null, title: string): SpeechSegment {
  const base = { topicId: 't-1', title, parts: [], characters: 0 };
  return conceptId === null ? { ...base, kind: 'topic' } : { ...base, kind: 'concept', conceptId };
}

const plan: PlannedSegment[] = [
  { segment: segment(null, 'Modelo relacional'), key: 'k-0', parts: [], characters: 2000 },
  { segment: segment('c-1', 'Tabla'), key: 'k-1', parts: [], characters: 40_000 },
  { segment: segment('c-2', 'Llave'), key: 'k-2', parts: [], characters: 40_000 },
];

interface Status {
  stored?: string[];
  sizeBytes?: number;
  missingVoiceBytes?: number;
  freeBytes?: number | null;
}

function setStatus({
  stored = [],
  sizeBytes = 0,
  missingVoiceBytes = 0,
  freeBytes = null,
}: Status) {
  mocks.status.mockReturnValue({
    isPending: false,
    isError: false,
    data: { plan, stored: new Set(stored), sizeBytes, missingVoiceBytes, freeBytes },
  });
}

function setPhase(phase: GenerationPhase, more: Partial<Generation> = {}) {
  mocks.generation.current = { ...mocks.generation.current, phase, ...more };
}

const page = () => (
  <Routes>
    <Route path="/cuadernos/:notebookId/audio" element={<NotebookAudioPage />} />
  </Routes>
);

/** Keeps the providers on `rerender`, which the page needs after a change of phase. */
function renderPage() {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/cuadernos/n-1/audio']}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  const result = render(page(), { wrapper });
  return { ...result, rerender: () => result.rerender(page()) };
}

describe('NotebookAudioPage', () => {
  beforeEach(() => {
    mocks.supported.value = true;
    mocks.voice.value = 'supertonic-f3';
    mocks.generation.current = {
      phase: { kind: 'idle' },
      threads: null,
      announcement: '',
      generated: new Set(),
      resumedWith: null,
    };
    mocks.saved.mockReturnValue({ isPending: false, isError: false, data: notebook });
    mocks.deleteAudio.mockResolvedValue(undefined);
    setStatus({});
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('waits for the saved notebook', () => {
    mocks.saved.mockReturnValue({ isPending: true });
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu cuaderno…');
  });

  it('says when the notebook no longer exists', () => {
    mocks.saved.mockReturnValue({
      isPending: false,
      isError: true,
      error: new ApiError({ type: '/errors/not-found', title: 'Not found', status: 404 }),
    });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Ese cuaderno ya no existe.');
    expect(screen.getByRole('link', { name: 'Volver a mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
  });

  it('offers to try again when the notebook does not load', async () => {
    const refetch = vi.fn();
    mocks.saved.mockReturnValue({ isPending: false, isError: true, error: new Error(), refetch });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cargar tu cuaderno.');
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('B35: describes the audio, warns of the 92 MB download and generates', async () => {
    setStatus({ missingVoiceBytes: 92 * MEBIBYTE });
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Audio de «Bases de datos»',
    );
    expect(screen.getByRole('link', { name: 'Volver al cuaderno' })).toHaveAttribute(
      'href',
      '/cuadernos/n-1',
    );
    expect(screen.getByText(/1 tema · 2 conceptos · unos 123 min de audio/)).toBeInTheDocument();
    expect(screen.getByText(/Voz femenina, acento latinoamericano\./)).toBeInTheDocument();
    expect(screen.getByText(/La primera vez descargamos la voz \(92 MB\)/)).toBeInTheDocument();
    expect(screen.getByText('1 concepto sin texto no se incluye.')).toBeInTheDocument();
    expect(screen.getByText('Voz: Supertonic 2.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Generar el audio' }));
    expect(mocks.start).toHaveBeenCalled();
  });

  it('B35: says nothing of the download when the voice is on this device', () => {
    mocks.voice.value = 'synthetic';
    renderPage();
    expect(screen.queryByText(/descargamos la voz/)).toBeNull();
    expect(screen.getByText(/Voz sintética de prueba\./)).toBeInTheDocument();
  });

  it('B35: warns when the device has too little space', () => {
    setStatus({ freeBytes: 10 * MEBIBYTE });
    renderPage();
    expect(screen.getByText(/le quedan 10 MB libres/)).toBeInTheDocument();
  });

  it('B35: has nothing to generate without texts', () => {
    mocks.saved.mockReturnValue({
      isPending: false,
      isError: false,
      data: { ...notebook, topics: [] },
    });
    renderPage();
    expect(
      screen.getByText('Escribe el texto de algún concepto para generar el audio.'),
    ).toBeInTheDocument();
  });

  it('says when this browser cannot generate the voice', () => {
    mocks.supported.value = false;
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Este navegador no puede generar la voz.');
    expect(screen.queryByRole('button', { name: 'Generar el audio' })).toBeNull();
  });

  it('waits while it checks the audio and says when it cannot', () => {
    mocks.status.mockReturnValue({ isPending: true, isError: false });
    const { unmount } = renderPage();
    expect(screen.getByText('Revisando el audio…')).toBeInTheDocument();
    unmount();

    mocks.status.mockReturnValue({ isPending: false, isError: true });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos revisar el audio');
  });

  it('says when another tab is generating', () => {
    setPhase({ kind: 'busy-elsewhere' });
    renderPage();
    expect(screen.getByText(/Ya se está generando audio en otra pestaña/)).toBeInTheDocument();
  });

  it('B36: shows the download of the voice, then the progress, and announces the milestones', () => {
    setPhase({ kind: 'downloading', loaded: 46 * MEBIBYTE, total: 92 * MEBIBYTE });
    const { rerender } = renderPage();
    expect(screen.getByText('Descargando la voz: 46 MB de 92 MB')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('max', String(92 * MEBIBYTE));

    setPhase(
      {
        kind: 'generating',
        percent: 50,
        secondsLeft: 180,
        current: { title: 'Llave', conceptNumber: 2 },
      },
      { announcement: '50 %' },
    );
    rerender();
    expect(screen.getByRole('progressbar', { name: '50 %' })).toHaveAttribute('value', '50');
    expect(screen.getByText('Faltan unos 3 minutos.')).toBeInTheDocument();
    expect(screen.getByText('Concepto 2 de 2: Llave')).toBeInTheDocument();
    expect(screen.getByText(/Mantén esta pantalla abierta/)).toBeInTheDocument();
    expect(screen.getAllByRole('status').some((node) => node.textContent === '50 %')).toBe(true);
  });

  it('B36: names the topic being announced and calculates the time left', () => {
    setPhase({
      kind: 'generating',
      percent: 0,
      secondsLeft: null,
      current: { title: 'Modelo relacional', conceptNumber: null },
    });
    renderPage();
    expect(screen.getByText('Calculando el tiempo que falta…')).toBeInTheDocument();
    expect(screen.getByText('Tema: Modelo relacional')).toBeInTheDocument();
  });

  it('B36: prepares the voice and starts', () => {
    setPhase({ kind: 'preparing' });
    const { unmount } = renderPage();
    expect(screen.getByText('Preparando la voz…')).toBeInTheDocument();
    unmount();
    setPhase({ kind: 'starting' });
    renderPage();
    expect(screen.getByText('Empezando…')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('says it goes on where it was left after the tab closed', () => {
    setStatus({ stored: ['k-0', 'k-1'] });
    setPhase({ kind: 'starting' }, { resumedWith: 1 });
    renderPage();
    expect(
      screen.getByText('Seguimos donde quedó: 1 de 2 conceptos ya estaban listos.'),
    ).toBeInTheDocument();
  });

  it('B37: pausing moves the focus to «Seguir generando», and going on back to «Pausar»', async () => {
    setPhase({ kind: 'generating', percent: 10, secondsLeft: null, current: null });
    const view = renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(mocks.pause).toHaveBeenCalled();
    setStatus({ stored: ['k-0', 'k-1'] });
    setPhase({ kind: 'paused' });
    view.rerender();
    expect(
      screen
        .getAllByRole('status')
        .some(
          (node) => node.textContent === '⏸\u00a0Pausaste la generación. 1 de 2 conceptos listos.',
        ),
    ).toBe(true);
    expect(screen.getByRole('progressbar', { name: '51 %' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Seguir generando' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Seguir generando' }));
    expect(mocks.resume).toHaveBeenCalled();
    setPhase({ kind: 'generating', percent: 51, secondsLeft: null, current: null });
    view.rerender();
    expect(screen.getByRole('button', { name: 'Pausar' })).toHaveFocus();
  });

  it('B37: stops after two closes on the same concept', () => {
    setPhase({ kind: 'stuck', title: 'Llave' });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('se detuvo dos veces en «Llave»');
    expect(screen.getByRole('button', { name: 'Seguir generando' })).toBeInTheDocument();
  });

  it('B37: says what failed and offers to try again', async () => {
    setPhase({ kind: 'failed', failure: { code: 'download', detail: '' } });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos descargar la voz.');
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(mocks.resume).toHaveBeenCalled();
  });

  it('B38: the audio is ready, with how long it took and the technical details', () => {
    setStatus({ stored: ['k-0', 'k-1', 'k-2'], sizeBytes: 44_100 * 600 });
    setPhase(
      { kind: 'finished', seconds: 125, generatedConcepts: 2, realTimeFactor: 0.2 },
      { threads: 4 },
    );
    renderPage();
    expect(screen.getByText(/El audio está listo: 2 conceptos, 10 min\./)).toHaveTextContent(
      'Lo generamos en 2 min.',
    );
    expect(screen.getByText('Ocupa 25 MB en este dispositivo.')).toBeInTheDocument();
    expect(screen.getByText('4 hilos · 0,20 s por segundo de audio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actualizar el audio/ })).toBeNull();
  });

  it('B38: one thread, and no details before generating here', () => {
    setStatus({ stored: ['k-0', 'k-1', 'k-2'] });
    setPhase(
      { kind: 'finished', seconds: 0, generatedConcepts: 0, realTimeFactor: null },
      { threads: 1 },
    );
    const { unmount } = renderPage();
    expect(screen.getByText('1 hilo')).toBeInTheDocument();
    unmount();

    setPhase({ kind: 'idle' });
    renderPage();
    expect(screen.queryByText('Detalles técnicos')).toBeNull();
  });

  it('B38: updates only the concepts that changed', async () => {
    setStatus({ stored: ['k-0', 'k-1'] });
    renderPage();
    expect(screen.getByText('1 de 2 conceptos con audio.')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Tabla · listo');
    expect(items[1]).toHaveTextContent('Llave · cambió, por generar');
    expect(items[2]).toHaveTextContent('Vacío · sin texto, no se incluye');
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar el audio (1 concepto)' }));
    expect(mocks.start).toHaveBeenCalled();
  });

  it('B38: says how many concepts it generated after an update', () => {
    setStatus({ stored: ['k-0', 'k-1'] });
    setPhase(
      { kind: 'finished', seconds: 30, generatedConcepts: 1, realTimeFactor: 0.2 },
      { generated: new Set(['k-2']) },
    );
    renderPage();
    expect(screen.getByText(/El audio está listo/)).toHaveTextContent(
      'Generamos 1 concepto en menos de un minuto.',
    );
  });

  it('B38: plays one concept at a time', async () => {
    setStatus({ stored: ['k-0', 'k-1', 'k-2'] });
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar «Tabla»' }));
    expect(container.querySelectorAll('audio')).toHaveLength(1);
    expect(container.querySelector('audio')).toHaveAttribute('src', 'blob:k-1');

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar «Llave»' }));
    expect(container.querySelectorAll('audio')).toHaveLength(1);
    expect(container.querySelector('audio')).toHaveAttribute('src', 'blob:k-2');
    expect(screen.getByRole('button', { name: 'Escuchar «Tabla»' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar «Llave»' }));
    expect(container.querySelector('audio')).toBeNull();
  });

  it('B38: deletes the audio of the notebook after asking', async () => {
    setStatus({ stored: ['k-0', 'k-1', 'k-2'], sizeBytes: 5 * MEBIBYTE });
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar el audio de este cuaderno' }));
    let dialog = screen.getByRole('dialog', {
      name: '¿Borrar el audio de «Bases de datos» de este dispositivo?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(mocks.deleteAudio).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar el audio de este cuaderno' }));
    dialog = screen.getByRole('dialog', {
      name: '¿Borrar el audio de «Bases de datos» de este dispositivo?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));
    expect(mocks.deleteAudio).toHaveBeenCalled();
    expect(mocks.reset).toHaveBeenCalled();
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
