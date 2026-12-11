import { useEffect, useRef } from 'react';
import { formatOutlineSummary, NotebookOutline } from '@/features/notebooks';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { omittedSummary } from '../model/omittedSummary';
import type { ImportPreview } from '../model/types';

interface ImportPreviewViewProps {
  readonly preview: ImportPreview;
  readonly onBack: () => void;
}

/** Second step of the import (sketches B13 and B14): the detected structure before saving it. */
export function ImportPreviewView({ preview, onBack }: ImportPreviewViewProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const omitted = omittedSummary(preview.omitted);

  // The step changes without a new page: move the focus so screen readers announce it.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="stack">
      <h1 ref={heading} tabIndex={-1}>
        Revisa tus apuntes
      </h1>
      {preview.structure === 'HEADINGS' ? (
        <Alert tone="success">Usamos tus títulos: # para los temas y ## para los conceptos.</Alert>
      ) : (
        <Alert>
          Tus apuntes no tienen títulos. Creamos un tema con un concepto por párrafo, y cada uno
          lleva sus primeras 6 palabras como título.
        </Alert>
      )}
      <p className="muted">
        {formatOutlineSummary(preview.topicCount, preview.conceptCount, preview.characterCount)}
      </p>
      {omitted ? <p>{omitted}</p> : null}
      <NotebookOutline topics={preview.topics} />
      <p className="muted">Podrás editar temas y conceptos más adelante.</p>
      <Button variant="secondary" block onClick={onBack}>
        Volver a mis apuntes
      </Button>
    </section>
  );
}
