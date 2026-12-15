import { Link } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { buttonClassName } from '@/shared/components/buttonClassName';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useAccount } from '../hooks/useAccount';
import { formatDate } from '../model/formatDate';
import type { Account } from '../model/types';

/** "Mi cuenta" (CU-07, sketch B29): the account details and the way to delete it (HU-04). */
export function AccountPage() {
  usePageTitle('Mi cuenta');
  const account = useAccount();

  return (
    <section className="stack">
      <h1>Mi cuenta</h1>
      {account.isPending ? <p role="status">Cargando tu cuenta…</p> : null}
      {account.isError ? (
        <>
          <Alert tone="error">No pudimos cargar tu cuenta.</Alert>
          <Button variant="secondary" onClick={() => void account.refetch()}>
            Intentar de nuevo
          </Button>
        </>
      ) : null}
      {account.data ? <AccountDetails account={account.data} /> : null}
    </section>
  );
}

function AccountDetails({ account }: { readonly account: Account }) {
  return (
    <>
      <dl className="account-details">
        <dt>Correo</dt>
        <dd>{account.email}</dd>
      </dl>
      <p>Cuenta creada el {formatDate(account.createdAt)}.</p>
      {account.privacyPolicyVersion && account.privacyPolicyAcceptedAt ? (
        <p>
          Aceptaste la <Link to="/politica-de-datos">política de datos</Link> (versión{' '}
          {account.privacyPolicyVersion}) el {formatDate(account.privacyPolicyAcceptedAt)}.
        </p>
      ) : null}
      <h2>Eliminar cuenta</h2>
      <p>Borra tu cuenta, tus cuadernos y todos tus datos. No se puede deshacer.</p>
      <Link to="/mi-cuenta/eliminar" className={buttonClassName('danger', true)}>
        Eliminar mi cuenta
      </Link>
    </>
  );
}
