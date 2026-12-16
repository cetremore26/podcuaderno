import markdown from '../../corpus/cuaderno-20000.md?raw';
import { firstConcepts, parseNotebook, type Notebook } from './notebook';

export const CORPUS_NAME = 'cuaderno-20000';

/** The fixed 20 000-character notebook of the voice benchmark (HU-14). */
export const corpus: Notebook = parseNotebook(markdown);

/** The first 10 concepts (2 topics) for the HU-15 audiobook. */
export const audiobookSubset: Notebook = firstConcepts(corpus, 10);
