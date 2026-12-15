import { z } from 'zod';
import { MAX_TITLE_LENGTH } from './limits';

/** Name of a topic in the rename dialog, with the messages of sketch B8. */
export const topicTitleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe un nombre.')
    .max(MAX_TITLE_LENGTH, 'Usa máximo 150 caracteres.'),
});

export type TopicTitleValues = z.output<typeof topicTitleSchema>;
