import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ForgotPasswordSentPage } from './ForgotPasswordSentPage';

const api = vi.hoisted(() => ({ requestPasswordReset: vi.fn() }));
vi.mock('../api/authApi', () => api);

function renderPage() {
  renderWithProviders(
    <Routes>
      <Route path="/recuperar-contrasena" element={<ForgotPasswordPage />} />
      <Route path="/recuperar-contrasena/revisa-tu-correo" element={<ForgotPasswordSentPage />} />
    </Routes>,
    { route: '/recuperar-contrasena' },
  );
}

describe('ForgotPasswordPage', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('checks the email before calling the backend', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: '¿Olvidaste tu contraseña?' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(await screen.findByText('Escribe tu correo.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Correo'), 'ana');
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(
      await screen.findByText('Escribe un correo válido, por ejemplo nombre@correo.com.'),
    ).toBeInTheDocument();
    expect(api.requestPasswordReset).not.toHaveBeenCalled();
  });

  it('sends the link and shows the generic check-your-email page with the email', async () => {
    api.requestPasswordReset.mockResolvedValue(undefined);
    renderPage();

    await userEvent.type(screen.getByLabelText('Correo'), ' Ana@Correo.com{Enter}');

    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument();
    expect(screen.getByText(/Si existe una cuenta con ana@correo\.com/)).toBeInTheDocument();
    expect(api.requestPasswordReset.mock.calls[0][0]).toBe('ana@correo.com');
  });

  it('explains when there is no connection or the link could not be sent', async () => {
    api.requestPasswordReset
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockRejectedValueOnce(new ApiError({ type: '/errors/internal', title: 'x', status: 500 }));
    renderPage();

    await userEvent.type(screen.getByLabelText('Correo'), 'ana@correo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión.');

    await userEvent.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(await screen.findByText(/No pudimos enviar el enlace/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicia sesión' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
  });
});
