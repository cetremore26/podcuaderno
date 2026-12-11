import { Link, useLocation } from 'react-router';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { emailFromState } from '../model/locationState';
import { PasswordResetRequestForm } from './PasswordResetRequestForm';

/** Same text whether or not the account exists, so nobody can tell accounts apart (HU-03, sketch B19). */
export function ForgotPasswordSentPage() {
  usePageTitle('Revisa tu correo');
  const email = emailFromState(useLocation().state);

  return (
    <section className="stack">
      <h1>Revisa tu correo</h1>
      <p>
        Si existe una cuenta con {email ?? 'ese correo'}, te enviamos un enlace para crear una nueva
        contraseña. Vence en 30 minutos y solo sirve una vez.
      </p>
      <p>¿No lo ves? Busca en &quot;Spam&quot; o &quot;Promociones&quot;.</p>
      <PasswordResetRequestForm email={email} />
      <p>
        <Link to="/iniciar-sesion">Ir a iniciar sesión</Link>
      </p>
    </section>
  );
}
