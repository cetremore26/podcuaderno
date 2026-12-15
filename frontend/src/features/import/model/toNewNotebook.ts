import type { NewNotebook } from '@/features/notebooks';
import type { ImportPreview } from './types';

/** The notebook to create from the preview: the edited title and the detected topics and concepts as they are. */
export function toNewNotebook(preview: ImportPreview, title: string): NewNotebook {
  return {
    title,
    topics: preview.topics.map((topic) => ({
      title: topic.title,
      concepts: topic.concepts.map((concept) => ({ title: concept.title, text: concept.text })),
    })),
  };
}
