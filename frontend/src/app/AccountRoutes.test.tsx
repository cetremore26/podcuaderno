import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/core/http/httpClient';
import { setAccessToken } from '@/core/http/session';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AppRoutes } from './AppRoutes';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

const ANA = {
  email: 'ana@correo.com',
  createdAt: '2026-12-14T15:00:00Z',
  privacyPolicyVersion: '1.0',
  privacyPolicyAcceptedAt: '2026-12-14T15:00:00Z',
};

function paragraphStartingWith(text: string) {
  return [...document.querySelectorAll('p')].find((p) => p.textContent?.startsWith(text));
}

function answer() {
  vi.mocked(requestJson).mockResolvedValue(ANA);
}

describe('account routes', () => {
  beforeEach(() => {
    setAccessToken({ value: 'abc', expiresAt: Date.now() + 60_000, subject: 'ana' });
  });

  afterEach(() => {
    setAccessToken(null);
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('shows the account with its dates and links to deleting it', async () => {
    answer();
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta' });

    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu cuenta…');
    expect(await screen.findByText('ana@correo.com')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeInTheDocument();
    expect(screen.getByText('Cuenta creada el 14 de diciembre de 2026.')).toBeInTheDocument();
    expect(paragraphStartingWith('Aceptaste')).toHaveTextContent(
      'Aceptaste la política de datos (versión 1.0) el 14 de diciembre de 2026.',
    );
    expect(screen.getByRole('link', { name: 'política de datos' })).toHaveAttribute(
      'href',
      '/politica-de-datos',
    );
    expect(screen.getByRole('link', { name: 'Eliminar mi cuenta' })).toHaveAttribute(
      'href',
      '/mi-cuenta/eliminar',
    );
    expect(requestJson).toHaveBeenCalledWith('/account');
    expect(document.title).toBe('Mi cuenta · Podcuaderno');
  });

  it('does not mention the policy when the account has no recorded consent', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      ...ANA,
      privacyPolicyVersion: null,
      privacyPolicyAcceptedAt: null,
    });
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta' });

    expect(await screen.findByText('ana@correo.com')).toBeInTheDocument();
    expect(paragraphStartingWith('Aceptaste')).toBeUndefined();
  });

  it('offers to retry when the account cannot be loaded', async () => {
    vi.mocked(requestJson).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.mocked(requestJson).mockResolvedValue(ANA);
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu cuenta.');
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    expect(await screen.findByText('ana@correo.com')).toBeInTheDocument();
  });

  it('links to "Mi cuenta" from the header', () => {
    answer();
    renderWithProviders(<AppRoutes />);

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute(
      'href',
      '/mi-cuenta',
    );
  });
});
