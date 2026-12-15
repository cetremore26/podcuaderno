import { Link } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { NOTEBOOK_GONE_MESSAGE } from '../model/errorMessages';

/** Sketch B16: the notebook was deleted, or never belonged to this user. */
export function NotebookGone() {
  return (
    <div className="stack">
      <Alert tone="error">{NOTEBOOK_GONE_MESSAGE}</Alert>
      <p>
        <Link to="/cuadernos">Volver a mis cuadernos</Link>
      </p>
    </div>
  );
}
