import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ForgotPasswordSentPage } from './ForgotPasswordSentPage';

const api = vi.hoisted(() => ({ requestPasswordReset: vi.fn() }));
vi.mock('../api/authApi', () => api);

describe('ForgotPasswordSentPage', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('says the same whether or not the account exists, and sends another link', async () => {
    api.requestPasswordReset.mockResolvedValue(undefined);
    renderWithProviders(<ForgotPasswordSentPage />, {
      route: {
        pathname: '/recuperar-contrasena/revisa-tu-correo',
        state: { email: 'ana@correo.com' },
      },
    });

    expect(
      screen.getByText(
        'Si existe una cuenta con ana@correo.com, te enviamos un enlace para crear una nueva contraseña. Vence en 30 minutos y solo sirve una vez.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Correo')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme otro enlace' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Listo. Si existe una cuenta con ese correo, te llegará un enlace nuevo en unos minutos. Si lo pediste hace menos de 2 minutos, espera un poco.',
    );
    expect(api.requestPasswordReset.mock.calls[0][0]).toBe('ana@correo.com');
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
  });

  it('asks for the email when the page is opened directly', async () => {
    api.requestPasswordReset.mockRejectedValue(new TypeError('Failed to fetch'));
    renderWithProviders(<ForgotPasswordSentPage />, {
      route: '/recuperar-contrasena/revisa-tu-correo',
    });

    expect(screen.getByText(/Si existe una cuenta con ese correo/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Correo'), 'ana@correo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme otro enlace' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión.');
  });
});
