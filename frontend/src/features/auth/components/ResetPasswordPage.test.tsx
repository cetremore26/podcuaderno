import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { LocationProbe } from '@/test/LocationProbe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ResetPasswordPage } from './ResetPasswordPage';

const api = vi.hoisted(() => ({
  checkPasswordResetToken: vi.fn(),
  resetPassword: vi.fn(),
  requestPasswordReset: vi.fn(),
}));
vi.mock('../api/authApi', () => api);

function renderPage(route = '/restablecer-contrasena#token=abc-123') {
  return renderWithProviders(
    <StrictMode>
      <Routes>
        <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
        <Route path="/iniciar-sesion" element={<h1>Inicia sesión</h1>} />
      </Routes>
      <LocationProbe />
    </StrictMode>,
    { route },
  );
}

function businessRule(code: string): ApiError {
  return new ApiError({ type: '/errors/business-rule', title: 'Business rule', status: 422, code });
}

async function openValidLink() {
  api.checkPasswordResetToken.mockResolvedValue(undefined);
  renderPage();
  return screen.findByRole('heading', { name: 'Crea una nueva contraseña' });
}

async function typeNewPasswordTwice(password: string) {
  await userEvent.type(screen.getByLabelText('Nueva contraseña'), password);
  await userEvent.type(screen.getByLabelText('Confirmar contraseña'), password);
}

describe('ResetPasswordPage', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('offers a new link at once when there is no token', () => {
    renderPage('/restablecer-contrasena');

    expect(screen.getByRole('heading', { name: 'Este enlace ya no sirve' })).toBeVisible();
    expect(screen.getByLabelText('Correo')).toBeInTheDocument();
    expect(api.checkPasswordResetToken).not.toHaveBeenCalled();
  });

  it('checks the link once while showing that it is being checked, and removes the token', async () => {
    let finish: () => void = () => undefined;
    api.checkPasswordResetToken.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Revisando tu enlace…');
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/restablecer-contrasena$/);
    finish();

    expect(await screen.findByRole('heading', { name: 'Crea una nueva contraseña' })).toBeVisible();
    expect(
      screen.getByText('Al guardarla cerraremos tu sesión en todos tus dispositivos.'),
    ).toBeInTheDocument();
    expect(api.checkPasswordResetToken).toHaveBeenCalledTimes(1);
    expect(api.checkPasswordResetToken.mock.calls[0][0]).toBe('abc-123');
  });

  it('offers a new link when the link expired or was used', async () => {
    api.checkPasswordResetToken.mockRejectedValue(businessRule('invalid-password-reset-token'));
    api.requestPasswordReset.mockResolvedValue(undefined);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Este enlace ya no sirve' })).toBeVisible();
    expect(screen.getByText(/Venció, ya se usó o no es válido/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Correo'), 'ana@correo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme otro enlace' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/te llegará un enlace nuevo/);
    expect(api.requestPasswordReset.mock.calls[0][0]).toBe('ana@correo.com');
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
  });

  it('lets the user check the link again after an unexpected failure', async () => {
    api.checkPasswordResetToken
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(undefined);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión.');
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    expect(await screen.findByRole('heading', { name: 'Crea una nueva contraseña' })).toBeVisible();
  });

  it('tells how many characters are missing before calling the backend', async () => {
    await openValidLink();

    await userEvent.type(screen.getByLabelText('Nueva contraseña'), '123456');
    await userEvent.type(screen.getByLabelText('Confirmar contraseña'), '123456');
    expect(screen.getByLabelText('Nueva contraseña')).toHaveAccessibleDescription(
      'Usa al menos 8 caracteres. Te faltan 2.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByText('Usa al menos 8 caracteres. Te faltan 2.')).toHaveClass(
      'field__error',
    );
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it('says under the confirmation that the passwords do not match, before calling the backend', async () => {
    await openValidLink();
    const confirmation = screen.getByLabelText('Confirmar contraseña');

    await userEvent.type(screen.getByLabelText('Nueva contraseña'), 'nueva-clave-segura');
    await userEvent.type(confirmation, 'otra-clave-segura');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(confirmation).toHaveAttribute('aria-invalid', 'true');
    expect(confirmation).toHaveAccessibleDescription('Las contraseñas no coinciden.');
    expect(confirmation).toHaveAttribute('autocomplete', 'new-password');
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it('saves the new password and goes to the login with the notice', async () => {
    api.resetPassword.mockResolvedValue(undefined);
    await openValidLink();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Nueva contraseña')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveAttribute('type', 'text');
    await userEvent.type(screen.getByLabelText('Nueva contraseña'), 'nueva-clave-segura');
    await userEvent.type(
      screen.getByLabelText('Confirmar contraseña'),
      'nueva-clave-segura{Enter}',
    );

    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(api.resetPassword.mock.calls[0][0]).toEqual({
      token: 'abc-123',
      password: 'nueva-clave-segura',
    });
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/iniciar-sesion$/);
  });

  it('explains a password the server rejects and keeps the form', async () => {
    api.resetPassword.mockRejectedValue(businessRule('invalid-password'));
    await openValidLink();

    await typeNewPasswordTwice('nueva-clave-segura');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Usa una contraseña de 8 a 128 caracteres.',
    );
    expect(screen.getByLabelText('Nueva contraseña')).toBeInTheDocument();
  });

  it('offers a new link when it expires while typing', async () => {
    api.resetPassword.mockRejectedValue(businessRule('invalid-password-reset-token'));
    await openValidLink();

    await typeNewPasswordTwice('nueva-clave-segura');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByRole('heading', { name: 'Este enlace ya no sirve' })).toBeVisible();
  });
});
