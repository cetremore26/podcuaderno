import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useImportNotes } from '../hooks/useImportNotes';
import { useSaveImportedNotebook } from '../hooks/useSaveImportedNotebook';
import { importErrorMessage, saveImportErrorMessage } from '../model/errorMessages';
import type { ImportPreview, ImportSource } from '../model/types';
import { isWordFile } from '../model/validation';
import { ImportPreviewView } from './ImportPreviewView';
import { ImportSourceForm } from './ImportSourceForm';

type Step =
  | { readonly step: 'source' }
  | { readonly step: 'preview'; readonly preview: ImportPreview; readonly word: boolean };

function isWordSource(source: ImportSource): boolean {
  return source.mode === 'file' && isWordFile(source.file.name);
}

/**
 * Import notes (HU-07, HU-09): first the source, then the preview of the detected structure. The source form
 * stays mounted (hidden) during the preview, so going back keeps the pasted text or the chosen file.
 */
export function ImportPage() {
  const importNotes = useImportNotes();
  const saveNotebook = useSaveImportedNotebook();
  const [current, setCurrent] = useState<Step>({ step: 'source' });
  const sourceHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(current.step);
  usePageTitle(current.step === 'source' ? 'Importar apuntes' : 'Revisa tus apuntes');

  useEffect(() => {
    if (current.step === 'source' && previousStep.current === 'preview') {
      sourceHeading.current?.focus();
    }
    previousStep.current = current.step;
  }, [current.step]);

  return (
    <>
      <section className="stack" hidden={current.step !== 'source'}>
        <p>
          <Link to="/cuadernos">
            <span aria-hidden="true">←&nbsp;</span>Mis cuadernos
          </Link>
        </p>
        <h1 ref={sourceHeading} tabIndex={-1}>
          Importar apuntes
        </h1>
        <p>
          Pega tu texto o sube un archivo .txt, .md o .docx (Word). Si usas # y ##, o los estilos
          Título 1 y Título 2 de Word, respetamos esa estructura.
        </p>
        <ImportSourceForm
          pending={importNotes.isPending}
          errorMessage={
            importNotes.isError
              ? importErrorMessage(
                  importNotes.error,
                  importNotes.variables !== undefined && isWordSource(importNotes.variables),
                )
              : undefined
          }
          onSubmit={(source) =>
            importNotes.mutate(source, {
              onSuccess: (preview) =>
                setCurrent({ step: 'preview', preview, word: isWordSource(source) }),
            })
          }
        />
      </section>
      {current.step === 'preview' ? (
        <ImportPreviewView
          preview={current.preview}
          word={current.word}
          saving={saveNotebook.isPending}
          errorMessage={
            saveNotebook.isError ? saveImportErrorMessage(saveNotebook.error) : undefined
          }
          onSave={(title) => saveNotebook.save(current.preview, title)}
          onBack={() => {
            saveNotebook.reset();
            setCurrent({ step: 'source' });
          }}
        />
      ) : null}
    </>
  );
}
