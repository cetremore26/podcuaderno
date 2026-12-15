import { z } from 'zod';
import type { ImportSource } from './types';
import { fileProblem, textProblem } from './validation';

export const importSourceSchema = z
  .object({
    mode: z.enum(['text', 'file']),
    text: z.string(),
    files: z.custom<FileList | undefined>(),
  })
  .superRefine((values, ctx) => {
    const problem =
      values.mode === 'text' ? textProblem(values.text) : fileProblem(values.files?.[0]);
    if (problem) {
      ctx.addIssue({
        code: 'custom',
        path: [values.mode === 'text' ? 'text' : 'files'],
        message: problem,
      });
    }
  });

export type ImportSourceValues = z.input<typeof importSourceSchema>;

/** The validated form as the request to send; only the field of the chosen mode travels. */
export function toImportSource(values: ImportSourceValues): ImportSource {
  const file = values.files?.[0];
  return values.mode === 'file' && file
    ? { mode: 'file', file }
    : { mode: 'text', text: values.text };
}

// Same rule as notebooks/model/schemas (backend Title value object); features do not share internal models.
const TITLE_MAX_LENGTH = 150;

export const notebookTitleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe un nombre.')
    .max(TITLE_MAX_LENGTH, 'Usa máximo 150 caracteres.'),
});

export type NotebookTitleValues = z.output<typeof notebookTitleSchema>;
