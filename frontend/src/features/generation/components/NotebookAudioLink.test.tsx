import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { NotebookAudioLink } from './NotebookAudioLink';

const mocks = vi.hoisted(() => ({ hasAudio: vi.fn() }));

vi.mock('../hooks/useHasNotebookAudio', () => ({ useHasNotebookAudio: mocks.hasAudio }));
vi.mock('@/features/auth', () => ({ useSession: () => ({ subject: 'u-1' }) }));

describe('NotebookAudioLink (B34)', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('opens the audio page of the notebook', () => {
    mocks.hasAudio.mockReturnValue(false);
    renderWithProviders(<NotebookAudioLink notebookId="n 1" unsaved={false} hasText />);
    expect(screen.getByRole('link', { name: 'Generar el audio' })).toHaveAttribute(
      'href',
      '/cuadernos/n%201/audio',
    );
    expect(mocks.hasAudio).toHaveBeenCalledWith('u-1', 'n 1');
  });

  it('says «Audio del cuaderno» when this device already has some', () => {
    mocks.hasAudio.mockReturnValue(true);
    renderWithProviders(<NotebookAudioLink notebookId="n-1" unsaved={false} hasText={false} />);
    expect(screen.getByRole('link', { name: 'Audio del cuaderno' })).toBeInTheDocument();
  });

  it('waits for the changes to be saved', () => {
    mocks.hasAudio.mockReturnValue(false);
    renderWithProviders(<NotebookAudioLink notebookId="n-1" unsaved hasText />);
    const button = screen.getByRole('button', { name: 'Generar el audio' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Espera a que se guarden tus cambios.');
  });

  it('asks for some text when no concept has any', () => {
    mocks.hasAudio.mockReturnValue(false);
    renderWithProviders(<NotebookAudioLink notebookId="n-1" unsaved={false} hasText={false} />);
    expect(screen.getByRole('button', { name: 'Generar el audio' })).toHaveAccessibleDescription(
      'Escribe el texto de algún concepto para generar el audio.',
    );
  });
});
