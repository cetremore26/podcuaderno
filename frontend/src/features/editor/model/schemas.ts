import { z } from 'zod';
import { MAX_TITLE_LENGTH } from './limits';

/** A name typed in a dialog (renaming a topic, splitting a concept), with the messages of sketch B8. */
export const nameSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe un nombre.')
    .max(MAX_TITLE_LENGTH, 'Usa máximo 150 caracteres.'),
});

export type NameValues = z.output<typeof nameSchema>;
