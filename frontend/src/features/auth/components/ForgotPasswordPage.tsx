import { Link, useNavigate } from 'react-router';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useRequestPasswordReset } from '../hooks/useRequestPasswordReset';
import { resendErrorMessage } from '../model/errorMessages';
import { EmailLinkRequestForm } from './EmailLinkRequestForm';

/** Asks for a link to create a new password (HU-03, sketch B18). */
export function ForgotPasswordPage() {
  usePageTitle('¿Olvidaste tu contraseña?');
  const navigate = useNavigate();
  const request = useRequestPasswordReset();

  return (
    <section className="stack">
      <h1>¿Olvidaste tu contraseña?</h1>
      <p>Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva.</p>
      <EmailLinkRequestForm
        submitLabel="Enviarme el enlace"
        primary
        pending={request.isPending}
        succeeded={false}
        errorMessage={request.isError ? resendErrorMessage(request.error) : undefined}
        onSubmit={(email) =>
          request.mutate(email, {
            onSuccess: () =>
              navigate('/recuperar-contrasena/revisa-tu-correo', { state: { email } }),
          })
        }
      />
      <p>
        ¿La recordaste? <Link to="/iniciar-sesion">Inicia sesión</Link>
      </p>
    </section>
  );
}
