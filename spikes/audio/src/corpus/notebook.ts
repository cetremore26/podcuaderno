/** A notebook as the app models it: topics (`#`) that hold concepts (`##`). */
export interface Concept {
  readonly title: string;
  readonly text: string;
}

export interface Topic {
  readonly title: string;
  readonly concepts: readonly Concept[];
}

export interface Notebook {
  readonly topics: readonly Topic[];
}

const MAX_BLANK_LINES = 1;

/**
 * Same cleaning as the app (ADR-0013, `CleanText`): NFC, single spaces, no spaces around line
 * breaks and at most one blank line in a row.
 */
export function cleanText(raw: string): string {
  const lines = raw
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim());
  const kept: string[] = [];
  let blank = 0;
  for (const line of lines) {
    blank = line === '' ? blank + 1 : 0;
    if (blank <= MAX_BLANK_LINES) kept.push(line);
  }
  return kept.join('\n').trim();
}

/** Parses the Markdown the app imports: `# Topic` and `## Concept`, followed by the concept text. */
export function parseNotebook(markdown: string): Notebook {
  const topics: { title: string; concepts: { title: string; lines: string[] }[] }[] = [];
  for (const line of markdown.normalize('NFC').replace(/\r\n?/g, '\n').split('\n')) {
    if (line.startsWith('# ')) {
      topics.push({ title: line.slice(2).trim(), concepts: [] });
    } else if (line.startsWith('## ')) {
      const topic = topics.at(-1);
      if (!topic) throw new Error('A concept needs a topic before it');
      topic.concepts.push({ title: line.slice(3).trim(), lines: [] });
    } else {
      topics.at(-1)?.concepts.at(-1)?.lines.push(line);
    }
  }
  return {
    topics: topics.map((topic) => ({
      title: topic.title,
      concepts: topic.concepts.map((concept) => ({
        title: concept.title,
        text: cleanText(concept.lines.join('\n')),
      })),
    })),
  };
}

/** RNF-11 counts the UTF-16 length of every concept text; titles do not count. */
export function characterCount(notebook: Notebook): number {
  return notebook.topics
    .flatMap((topic) => topic.concepts)
    .reduce((sum, concept) => sum + concept.text.length, 0);
}

export function conceptCount(notebook: Notebook): number {
  return notebook.topics.reduce((sum, topic) => sum + topic.concepts.length, 0);
}

/** The first `count` concepts, keeping their topics (the HU-15 audiobook uses the first 10). */
export function firstConcepts(notebook: Notebook, count: number): Notebook {
  const topics: Topic[] = [];
  let left = count;
  for (const topic of notebook.topics) {
    if (left <= 0) break;
    const concepts = topic.concepts.slice(0, left);
    left -= concepts.length;
    topics.push({ title: topic.title, concepts });
  }
  return { topics };
}
