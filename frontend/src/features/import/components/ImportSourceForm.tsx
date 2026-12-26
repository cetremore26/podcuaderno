import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { formatCount } from '../model/formatCount';
import { MAX_CHARACTERS } from '../model/limits';
import { importSourceSchema, toImportSource, type ImportSourceValues } from '../model/schemas';
import type { ImportSource } from '../model/types';

// The Word MIME type lets the iPhone offer .docx files from «Archivos»; the server still decides by extension.
const ACCEPT =
  '.txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface ImportSourceFormProps {
  readonly pending: boolean;
  readonly errorMessage?: string;
  readonly onSubmit: (source: ImportSource) => void;
}

/** Paste the notes or choose a file, checked with the same limits as the server (sketches B11 and B12). */
export function ImportSourceForm({ pending, errorMessage, onSubmit }: ImportSourceFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ImportSourceValues>({
    resolver: zodResolver(importSourceSchema),
    defaultValues: { mode: 'text', text: '', files: undefined },
  });
  const mode = useWatch({ control, name: 'mode' });
  const text = useWatch({ control, name: 'text' }) ?? '';

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((values) => onSubmit(toImportSource(values)))}
    >
      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      <fieldset className="choice">
        <legend className="field__label">¿Cómo quieres traer tus apuntes?</legend>
        <label className="choice__option">
          <input type="radio" value="text" {...register('mode')} />
          Pegar texto
        </label>
        <label className="choice__option">
          <input type="radio" value="file" {...register('mode')} />
          Subir archivo
        </label>
      </fieldset>
      {mode === 'text' ? (
        <div className="field">
          <TextAreaField
            label="Tus apuntes"
            spellCheck={false}
            error={errors.text?.message}
            {...register('text')}
          />
          <p className="field__hint" aria-live="polite">
            {formatCount(text.length)} de {formatCount(MAX_CHARACTERS)} caracteres
          </p>
        </div>
      ) : (
        <TextField
          label="Archivo"
          type="file"
          accept={ACCEPT}
          hint=".txt, .md o .docx, hasta 5 MB"
          error={errors.files?.message}
          {...register('files')}
        />
      )}
      <Button type="submit" block disabled={pending}>
        {pending ? 'Leyendo tus apuntes…' : 'Ver vista previa'}
      </Button>
    </form>
  );
}
