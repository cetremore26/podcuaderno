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
  readonly saving: boolean;
  readonly errorMessage?: string;
  readonly onSave: (title: string) => void;
  readonly onBack: () => void;
}

/** Second step of the import (sketches B13 to B15): the detected structure, the title and the save button. */
export function ImportPreviewView({
  preview,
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
