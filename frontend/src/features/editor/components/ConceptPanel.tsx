import { useRef, useState } from 'react';
import { Button } from '@/shared/components/Button';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { conceptPanelId, conceptSplitId, conceptTextId, conceptTitleId } from '../model/domIds';
import { canSplitAt, type ConceptChanges } from '../model/operations';
import { formatCharacters } from '../model/summary';
import type { EditableConcept } from '../model/types';
import { titleError } from '../model/validation';
import { SpokenTextField } from './SpokenTextField';

interface ConceptPanelProps {
  readonly concept: EditableConcept;
  readonly onEdit: (changes: ConceptChanges) => void;
  /** Splits at that offset of the text (sketch B26). */
  readonly onSplit: (offset: number) => void;
}

/** An open concept (sketch B23): its title, text and text for audio, saved automatically while typing. */
export function ConceptPanel({ concept, onEdit, onSplit }: ConceptPanelProps) {
  const text = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const splitHintId = `${conceptSplitId(concept.id)}-hint`;

  function followCursor() {
    setCursor(text.current?.selectionStart ?? null);
  }

  return (
    <div id={conceptPanelId(concept.id)} className="concept-panel stack">
      <TextField
        id={conceptTitleId(concept.id)}
        label="Título"
        autoComplete="off"
        value={concept.title}
        error={titleError(concept.title)}
        onChange={(event) => onEdit({ title: event.target.value })}
      />
      <TextAreaField
        ref={text}
        id={conceptTextId(concept.id)}
        label="Texto"
        value={concept.text}
        hint={formatCharacters(concept.text.length)}
        onChange={(event) => onEdit({ text: event.target.value })}
        onSelect={followCursor}
        onKeyUp={followCursor}
      />
      <div>
        <Button
          variant="secondary"
          id={conceptSplitId(concept.id)}
          aria-describedby={splitHintId}
          disabled={cursor === null || !canSplitAt(concept.text, cursor)}
          onClick={() => onSplit(text.current?.selectionStart ?? cursor ?? 0)}
        >
          Dividir aquí
        </Button>
        <p id={splitHintId} className="field__hint">
          Pon el cursor donde quieres dividir el concepto.
        </p>
      </div>
      <SpokenTextField concept={concept} onChange={(spokenText) => onEdit({ spokenText })} />
    </div>
  );
}
