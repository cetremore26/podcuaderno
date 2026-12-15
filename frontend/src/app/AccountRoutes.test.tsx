import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { requestJson } from '@/core/http/httpClient';
import { getAccessToken, setAccessToken } from '@/core/http/session';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AppRoutes } from './AppRoutes';

vi.mock('@/core/http/httpClient', () => ({ requestJson: vi.fn() }));

const ANA = {
  email: 'ana@correo.com',
  createdAt: '2026-12-14T15:00:00Z',
  privacyPolicyVersion: '1.0',
  privacyPolicyAcceptedAt: '2026-12-14T15:00:00Z',
};

const DRAFT = JSON.stringify({ baseVersion: 1, topics: [], savedAt: 1 });

function paragraphStartingWith(text: string) {
  return [...document.querySelectorAll('p')].find((p) => p.textContent?.startsWith(text));
}

function answer(deletion: () => Promise<unknown> = () => Promise.resolve(undefined)) {
  vi.mocked(requestJson).mockImplementation((path: string) =>
    path === '/account/deletions' ? deletion() : Promise.resolve(ANA),
  );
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

  it('enables the deletion only with the email of the account, with a visible help', async () => {
    answer();
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta/eliminar' });

    const field = await screen.findByLabelText(/Para confirmar, escribe tu correo:/);
    const button = screen.getByRole('button', { name: 'Eliminar mi cuenta para siempre' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Eliminar tu cuenta' }),
    ).toBeInTheDocument();
    expect(field).toHaveAccessibleName('Para confirmar, escribe tu correo: ana@correo.com');
    expect(field).toHaveAccessibleDescription(
      'Para eliminarla, escribe tu correo exactamente como aparece arriba.',
    );
    expect(button).toBeDisabled();

    await userEvent.type(field, 'ana@correo.co');
    expect(button).toBeDisabled();
    await userEvent.type(field, 'M ');
    expect(button).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute('href', '/mi-cuenta');
  });

  it('deletes the account, forgets everything of it on this device and says so on the home page', async () => {
    answer();
    localStorage.setItem('podcuaderno:draft:ana:n-1', DRAFT);
    localStorage.setItem('podcuaderno:draft:luis:n-2', DRAFT);
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta/eliminar' });

    await userEvent.type(
      await screen.findByLabelText(/Para confirmar, escribe tu correo:/),
      ' Ana@Correo.com',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar mi cuenta para siempre' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Podcuaderno' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Eliminamos tu cuenta y todos tus datos. Puedes volver a registrarte cuando quieras.',
    );
    expect(requestJson).toHaveBeenCalledWith('/account/deletions', {
      method: 'POST',
      body: '{"email":"Ana@Correo.com"}',
    });
    expect(getAccessToken()).toBeNull();
    expect(localStorage.getItem('podcuaderno:draft:ana:n-1')).toBeNull();
    expect(localStorage.getItem('podcuaderno:draft:luis:n-2')).toBe(DRAFT);
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('says when the email does not match or the account could not be deleted', async () => {
    let failure: unknown = new ApiError({
      type: '/errors/business-rule',
      title: 'Business rule violated',
      status: 422,
      code: 'email-confirmation-mismatch',
    });
    answer(() => Promise.reject(failure));
    renderWithProviders(<AppRoutes />, { route: '/mi-cuenta/eliminar' });
    await userEvent.type(
      await screen.findByLabelText(/Para confirmar, escribe tu correo:/),
      'ana@correo.com',
    );
    const button = screen.getByRole('button', { name: 'Eliminar mi cuenta para siempre' });

    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El correo no coincide con el de tu cuenta.',
    );

    failure = new TypeError('Failed to fetch');
    await userEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.',
      ),
    );
    expect(getAccessToken()).not.toBeNull();
  });
});
