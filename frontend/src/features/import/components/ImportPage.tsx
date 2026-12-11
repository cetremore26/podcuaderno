import { useState } from 'react';
import { Link } from 'react-router';
import { formatOutlineSummary } from '@/features/notebooks';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useImportNotes } from '../hooks/useImportNotes';
import { importErrorMessage } from '../model/errorMessages';
import type { ImportPreview } from '../model/types';
import { ImportSourceForm } from './ImportSourceForm';

type Step =
  { readonly step: 'source' } | { readonly step: 'preview'; readonly preview: ImportPreview };

/** Import notes (HU-07, HU-09): first the source, then the preview of the detected structure. */
export function ImportPage() {
  usePageTitle('Importar apuntes');
  const importNotes = useImportNotes();
  const [current, setCurrent] = useState<Step>({ step: 'source' });

  if (current.step === 'preview') {
    const { preview } = current;
    return (
      <section className="stack">
        <h1>Revisa tus apuntes</h1>
        <p>
          {formatOutlineSummary(preview.topicCount, preview.conceptCount, preview.characterCount)}
        </p>
      </section>
    );
  }

  return (
    <section className="stack">
      <p>
        <Link to="/cuadernos">
          <span aria-hidden="true">←&nbsp;</span>Mis cuadernos
        </Link>
      </p>
      <h1>Importar apuntes</h1>
      <p>
        Pega tu texto o sube un archivo .txt o .md. Si usas # para los temas y ## para los
        conceptos, respetamos esa estructura.
      </p>
      <ImportSourceForm
        pending={importNotes.isPending}
        errorMessage={importNotes.isError ? importErrorMessage(importNotes.error) : undefined}
        onSubmit={(source) =>
          importNotes.mutate(source, {
            onSuccess: (preview) => setCurrent({ step: 'preview', preview }),
          })
        }
      />
    </section>
  );
}
