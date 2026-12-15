import { Link, useLocation } from 'react-router';
import { noticeFromState, useSession } from '@/features/auth';
import { Alert } from '@/shared/components/Alert';
import { buttonClassName } from '@/shared/components/buttonClassName';
import { usePageTitle } from '@/shared/hooks/usePageTitle';

export function HomePage() {
  usePageTitle();
  const session = useSession();
  const notice = noticeFromState(useLocation().state);

  return (
    <section className="stack">
      {notice === 'account-deleted' && !session ? (
        <Alert tone="success">
          Eliminamos tu cuenta y todos tus datos. Puedes volver a registrarte cuando quieras.
        </Alert>
      ) : null}
      <h1>Podcuaderno</h1>
      <p>Convierte tus apuntes en un audiolibro organizado por temas.</p>
      {session ? (
        <Link to="/cuadernos" className={buttonClassName('primary', true)}>
          Mis cuadernos
        </Link>
      ) : (
        <>
          <Link to="/registro" className={buttonClassName('primary', true)}>
            Crear cuenta
          </Link>
          <Link to="/iniciar-sesion" className={buttonClassName('secondary', true)}>
            Iniciar sesión
          </Link>
        </>
      )}
    </section>
  );
}
