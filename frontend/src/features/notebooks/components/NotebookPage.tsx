import { Link, useParams } from 'react-router';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useNotebook } from '../hooks/useNotebook';
import { isNotebookGone, NOTEBOOK_GONE_MESSAGE } from '../model/errorMessages';
import { formatOutlineSummary } from '../model/outlineSummary';
import type { NotebookDetails } from '../model/types';
import { NotebookOutline } from './NotebookOutline';

/** Read-only notebook with its topics and concepts (HU-07, sketch B16). Editing arrives with HU-11. */
export function NotebookPage() {
  const { notebookId = '' } = useParams();
  const notebook = useNotebook(notebookId);

  return (
    <section className="stack">
      <p>
        <Link to="/cuadernos">
          <span aria-hidden="true">←&nbsp;</span>Mis cuadernos
        </Link>
      </p>
      <NotebookContent query={notebook} />
    </section>
  );
}

interface NotebookContentProps {
  readonly query: ReturnType<typeof useNotebook>;
}

function NotebookContent({ query }: NotebookContentProps) {
  usePageTitle(query.data?.title ?? 'Cuaderno');

  if (query.isPending) {
    return <p role="status">Cargando tu cuaderno…</p>;
  }
  if (query.isError && isNotebookGone(query.error)) {
    return (
      <div className="stack">
        <Alert tone="error">{NOTEBOOK_GONE_MESSAGE}</Alert>
        <p>
          <Link to="/cuadernos">Volver a mis cuadernos</Link>
        </p>
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="stack">
        <Alert tone="error">No pudimos cargar tu cuaderno.</Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Intentar de nuevo
        </Button>
      </div>
    );
  }
  return <NotebookDetailsView notebook={query.data} />;
}

function NotebookDetailsView({ notebook }: { readonly notebook: NotebookDetails }) {
  const conceptCount = notebook.topics.reduce((sum, topic) => sum + topic.concepts.length, 0);

  return (
    <>
      <h1 className="notebook-page__title">{notebook.title}</h1>
      {notebook.topics.length === 0 ? (
        <p>Este cuaderno todavía no tiene temas. Pronto podrás agregarlos.</p>
      ) : (
        <>
          <p className="muted">
            {formatOutlineSummary(notebook.topics.length, conceptCount, notebook.characterCount)}
          </p>
          <p>Pronto podrás editar y escuchar este cuaderno.</p>
          <NotebookOutline topics={notebook.topics} />
        </>
      )}
    </>
  );
}
