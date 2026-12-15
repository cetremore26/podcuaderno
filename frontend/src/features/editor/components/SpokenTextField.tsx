import { useRef, useState } from 'react';
import { Button } from '@/shared/components/Button';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { conceptSpokenTextId } from '../model/domIds';
import type { EditableConcept } from '../model/types';

interface SpokenTextFieldProps {
  readonly concept: EditableConcept;
  /** The new text to listen to; null removes it, and a blank one also counts as none (HU-12). */
  readonly onChange: (spokenText: string | null) => void;
}

/**
 * "Texto para audio (opcional)" (sketch B23): how the concept should sound. It never replaces the text, which the
 * reading view and the preview keep showing. Open from the start when the concept already has one.
 */
export function SpokenTextField({ concept, onChange }: SpokenTextFieldProps) {
  const [openAtFirst] = useState(concept.spokenText !== null);
  const field = useRef<HTMLTextAreaElement>(null);

  return (
    <details className="spoken-text" open={openAtFirst}>
      <summary>Texto para audio (opcional)</summary>
      <div className="stack">
        <TextAreaField
          ref={field}
          id={conceptSpokenTextId(concept.id)}
          label="Texto para audio"
          hint="Escribe cómo debe sonar este concepto, por ejemplo «ese cu ele» en vez de «SQL». Si lo dejas vacío, se escucha el texto de arriba."
          value={concept.spokenText ?? ''}
          onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
        />
        {concept.spokenText === null ? null : (
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                onChange(null);
                field.current?.focus();
              }}
            >
              Quitar texto para audio
            </Button>
          </div>
        )}
      </div>
    </details>
  );
}
