import { ResultsStore } from '../bench/resultsStore';
import { RunJournal } from '../bench/runJournal';

/** Shared, page-wide objects backed by `localStorage`. */
export const results = new ResultsStore(localStorage);
export const journal = new RunJournal(localStorage);
