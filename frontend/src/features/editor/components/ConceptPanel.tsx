import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { conceptPanelId, conceptTitleId } from '../model/domIds';
import type { ConceptChanges } from '../model/operations';
import { formatCharacters } from '../model/summary';
import type { EditableConcept } from '../model/types';
import { titleError } from '../model/validation';

interface ConceptPanelProps {
  readonly concept: EditableConcept;
  readonly onEdit: (changes: ConceptChanges) => void;
}

/** An open concept (sketch B23): its title and text, saved automatically while typing. */
export function ConceptPanel({ concept, onEdit }: ConceptPanelProps) {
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
        label="Texto"
        value={concept.text}
        hint={formatCharacters(concept.text.length)}
        onChange={(event) => onEdit({ text: event.target.value })}
      />
    </div>
  );
}
