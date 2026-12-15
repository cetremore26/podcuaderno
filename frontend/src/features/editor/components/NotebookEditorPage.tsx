import { Link, useParams } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useEditableNotebook } from '../hooks/useEditableNotebook';
import { isNotebookGone, NOTEBOOK_GONE_MESSAGE } from '../model/errorMessages';
import { NotebookEditor } from './NotebookEditor';

/** Page of a notebook, where it is edited (HU-11, sketch B22; replaces the read-only B16). */
export function NotebookEditorPage() {
  const { notebookId = '' } = useParams();
  const query = useEditableNotebook(notebookId);
  usePageTitle(query.data?.title ?? 'Cuaderno');

  return (
    <section className="stack editor">
      <EditorContent query={query} />
    </section>
  );
}

function EditorContent({ query }: { readonly query: ReturnType<typeof useEditableNotebook> }) {
  if (query.isPending) {
    return <p role="status">Cargando tu cuaderno…</p>;
  }
  if (query.isError && isNotebookGone(query.error)) {
    return <NotebookGone />;
  }
  if (query.isError) {
    return (
      <div className="stack">
        <BackToNotebooks />
        <Alert tone="error">No pudimos cargar tu cuaderno.</Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Intentar de nuevo
        </Button>
      </div>
    );
  }
  return <NotebookEditor key={query.data.id} notebook={query.data} />;
}

function BackToNotebooks() {
  return (
    <p>
      <Link to="/cuadernos">
        <span aria-hidden="true">←&nbsp;</span>Mis cuadernos
      </Link>
    </p>
  );
}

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
