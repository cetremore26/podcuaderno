import { useId } from 'react';

/** The parts of a concept the outline shows; saved concepts and import previews both have them. */
export interface OutlineConcept {
  readonly title: string;
  readonly text: string;
}

export interface OutlineTopic {
  readonly title: string;
  readonly concepts: readonly OutlineConcept[];
}

interface NotebookOutlineProps {
  readonly topics: readonly OutlineTopic[];
}

/**
 * Topics as level-2 headings and concepts as native disclosures (sketches B13 and B16): the keyboard opens
 * them with Enter or Space and screen readers announce whether each one is expanded. Shared by the notebook
 * page and the import preview. Titles may repeat, so the position is the key.
 */
export function NotebookOutline({ topics }: NotebookOutlineProps) {
  const id = useId();

  return (
    <div className="outline">
      {topics.map((topic, topicIndex) => {
        const headingId = `${id}-topic-${topicIndex}`;
        return (
          <section key={headingId} className="outline__topic" aria-labelledby={headingId}>
            <h2 id={headingId}>{topic.title}</h2>
            {topic.concepts.length === 0 ? (
              <p className="muted">(sin conceptos)</p>
            ) : (
              topic.concepts.map((concept, conceptIndex) => (
                <details key={`${headingId}-concept-${conceptIndex}`} className="concept">
                  <summary>{concept.title}</summary>
                  <p className={concept.text ? 'concept__text' : 'concept__text muted'}>
                    {concept.text || '(sin texto)'}
                  </p>
                </details>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
