import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { formatOutlineSummary, NotebookOutline } from '@/features/notebooks';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { TextField } from '@/shared/components/TextField';
import { omittedSummary } from '../model/omittedSummary';
import { notebookTitleSchema, type NotebookTitleValues } from '../model/schemas';
import type { ImportPreview } from '../model/types';

interface ImportPreviewViewProps {
  readonly preview: ImportPreview;
  /** The notes came from a Word file, so the structure was found with its styles (sketch B33). */
  readonly word: boolean;
  readonly saving: boolean;
  readonly errorMessage?: string;
  readonly onSave: (title: string) => void;
  readonly onBack: () => void;
}

const PARAGRAPHS_RESULT =
  'Creamos un tema con un concepto por párrafo, y cada uno lleva sus primeras 6 palabras como título.';

/** How the structure was found: the headings of Markdown or the styles of Word, or one concept per paragraph. */
function StructureNotice({
  structure,
  word,
}: {
  readonly structure: ImportPreview['structure'];
  readonly word: boolean;
}) {
  if (structure === 'HEADINGS') {
    return (
      <Alert tone="success">
        {word
          ? 'Usamos los estilos de tu Word: Título 1 para los temas y Título 2 para los conceptos.'
          : 'Usamos tus títulos: # para los temas y ## para los conceptos.'}
      </Alert>
    );
  }
  return (
    <Alert>
      {word
        ? `Tu documento no usa los estilos Título 1 y Título 2. ${PARAGRAPHS_RESULT}`
        : `Tus apuntes no tienen títulos. ${PARAGRAPHS_RESULT}`}
    </Alert>
  );
}

/** Second step of the import (sketches B13 to B15 and B33): the detected structure, the title and the save button. */
export function ImportPreviewView({
  preview,
  word,
  saving,
  errorMessage,
  onSave,
  onBack,
}: ImportPreviewViewProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const omitted = omittedSummary(preview.omitted);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NotebookTitleValues>({
    resolver: zodResolver(notebookTitleSchema),
    defaultValues: { title: preview.suggestedTitle },
  });

  // The step changes without a new page: move the focus so screen readers announce it.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="stack">
      <h1 ref={heading} tabIndex={-1}>
        Revisa tus apuntes
      </h1>
      <StructureNotice structure={preview.structure} word={word} />
      <p className="muted">
        {formatOutlineSummary(preview.topicCount, preview.conceptCount, preview.characterCount)}
      </p>
      {omitted ? <p>{omitted}</p> : null}
      <form className="stack" noValidate onSubmit={handleSubmit((values) => onSave(values.title))}>
        <TextField
          label="Nombre del cuaderno"
          autoComplete="off"
          error={errors.title?.message}
          {...register('title')}
        />
        <NotebookOutline topics={preview.topics} />
        <p className="muted">Podrás editar temas y conceptos más adelante.</p>
        {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
        <Button type="submit" block disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar cuaderno'}
        </Button>
        <Button variant="secondary" block onClick={onBack}>
          Volver a mis apuntes
        </Button>
      </form>
    </section>
  );
}
