import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useAccount } from '../hooks/useAccount';
import { useDeleteAccount } from '../hooks/useDeleteAccount';
import { deleteAccountErrorMessage } from '../model/errorMessages';
import { isDeletionConfirmed } from '../model/schemas';

/** "Eliminar tu cuenta" (HU-04, sketch B30): confirmed by typing the email of the account. */
export function DeleteAccountPage() {
  usePageTitle('Eliminar tu cuenta');
  const account = useAccount();

  return (
    <section className="stack">
      <p>
        <Link to="/mi-cuenta">
          <span aria-hidden="true">←&nbsp;</span>Mi cuenta
        </Link>
      </p>
      <h1>Eliminar tu cuenta</h1>
      <p>Al eliminarla borramos de inmediato:</p>
      <ul>
        <li>tu correo y tu contraseña,</li>
        <li>tus cuadernos, con sus temas y conceptos,</li>
        <li>tus consentimientos y tus eventos de uso,</li>
        <li>el audio generado en este dispositivo.</li>
      </ul>
      <p>
        Se cierra tu sesión en todos tus dispositivos. No se puede deshacer. Podrás volver a
        registrarte con el mismo correo cuando quieras.
      </p>
      {account.isPending ? <p role="status">Cargando tu cuenta…</p> : null}
      {account.isError ? (
        <>
          <Alert tone="error">No pudimos cargar tu cuenta.</Alert>
          <Button variant="secondary" onClick={() => void account.refetch()}>
            Intentar de nuevo
          </Button>
        </>
      ) : null}
      {account.data ? <DeletionForm accountEmail={account.data.email} /> : null}
    </section>
  );
}

function DeletionForm({ accountEmail }: { readonly accountEmail: string }) {
  const deletion = useDeleteAccount();
  const [typed, setTyped] = useState('');
  const fieldId = useId();
  const hintId = useId();
  const confirmed = isDeletionConfirmed(typed, accountEmail);

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (confirmed && !deletion.isPending) {
          deletion.mutate(typed.trim());
        }
      }}
    >
      {deletion.isError ? (
        <Alert tone="error">{deleteAccountErrorMessage(deletion.error)}</Alert>
      ) : null}
      <div className="field">
        <label className="field__label" htmlFor={fieldId}>
          Para confirmar, escribe tu correo: <strong>{accountEmail}</strong>
        </label>
        <input
          id={fieldId}
          className="field__input"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={typed}
          aria-describedby={hintId}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>
      <Button type="submit" variant="danger" block disabled={!confirmed || deletion.isPending}>
        {deletion.isPending ? 'Eliminando tu cuenta…' : 'Eliminar mi cuenta para siempre'}
      </Button>
      <p id={hintId} className="field__hint">
        Para eliminarla, escribe tu correo exactamente como aparece arriba.
      </p>
      <Link to="/mi-cuenta">Cancelar</Link>
    </form>
  );
}
