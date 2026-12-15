import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/core/http/httpClient';
import { getAccessToken, setAccessToken } from '@/core/http/session';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AppRoutes } from './AppRoutes';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

const DRAFT = JSON.stringify({ baseVersion: 1, topics: [], savedAt: 1 });

describe('AppLayout with a session', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('links the home page to the notebooks and logs out from the header', async () => {
    vi.mocked(requestJson).mockResolvedValue(undefined);
    setAccessToken({ value: 'abc', expiresAt: Date.now() + 60_000 });
    renderWithProviders(<AppRoutes />);

    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Mis cuadernos' })).toHaveAttribute(
      'href',
      '/cuadernos',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(vi.mocked(requestJson).mock.calls[0][0]).toBe('/auth/logout');
    expect(getAccessToken()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('warns before logging out with unsaved notebook changes, and then forgets them', async () => {
    vi.mocked(requestJson).mockResolvedValue(undefined);
    localStorage.setItem('podcuaderno:draft:ana:n-1', DRAFT);
    localStorage.setItem('podcuaderno:draft:luis:n-2', DRAFT);
    setAccessToken({ value: 'abc', expiresAt: Date.now() + 60_000, subject: 'ana' });
    renderWithProviders(<AppRoutes />);

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    const dialog = screen.getByRole('dialog', { name: 'Tienes cambios sin guardar' });
    expect(dialog).toHaveTextContent('Si cierras sesión ahora, se perderán.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(requestJson).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar sesión' }),
    );

    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(localStorage.getItem('podcuaderno:draft:ana:n-1')).toBeNull();
    expect(localStorage.getItem('podcuaderno:draft:luis:n-2')).toBe(DRAFT);
  });
});
