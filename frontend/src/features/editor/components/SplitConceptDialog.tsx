import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';
import { TextField } from '@/shared/components/TextField';
import { firstWords } from '../model/firstWords';
import { UNTITLED_CONCEPT } from '../model/limits';
import { nameSchema, type NameValues } from '../model/schemas';
import { normalizeSpokenText } from '@/core/audio/script/textToListen';
import type { EditableConcept } from '../model/types';

/** Words of the text after the cursor that name the new concept: the rule HU-09 uses for imported paragraphs. */
const PROPOSED_TITLE_WORDS = 6;

interface SplitConceptDialogProps {
  /** The concept and the offset of the cursor in its text, or null when closed. */
  readonly split: { readonly concept: EditableConcept; readonly offset: number } | null;
  /** False with 5 000 concepts. */
  readonly canAddConcept: boolean;
  readonly onSubmit: (newTitle: string) => void;
  readonly onClose: () => void;
}

/** "Dividir aquí" (sketch B26): the text after the cursor goes to a new concept right below. */
export function SplitConceptDialog({
  split,
  canAddConcept,
  onSubmit,
  onClose,
}: SplitConceptDialogProps) {
  const title = split ? `Dividir «${split.concept.title.trim() || '(sin título)'}»` : '';
  return (
    <Dialog open={split !== null} title={title} onClose={onClose}>
      {split ? (
        <SplitForm
          concept={split.concept}
          proposedTitle={firstWords(
            split.concept.text.slice(split.offset),
            PROPOSED_TITLE_WORDS,
            UNTITLED_CONCEPT,
          )}
          canAddConcept={canAddConcept}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      ) : null}
    </Dialog>
  );
}

function SplitForm({
  concept,
  proposedTitle,
  canAddConcept,
  onSubmit,
  onClose,
}: {
  readonly concept: EditableConcept;
  readonly proposedTitle: string;
  readonly canAddConcept: boolean;
  readonly onSubmit: (newTitle: string) => void;
  readonly onClose: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { title: proposedTitle },
  });

  return (
    <form className="stack" noValidate onSubmit={handleSubmit((values) => onSubmit(values.title))}>
      <p>El texto que está después del cursor pasa a un concepto nuevo, justo debajo.</p>
      <TextField
        label="Nombre del concepto nuevo"
        autoComplete="off"
        error={errors.title?.message}
        {...register('title')}
      />
      {normalizeSpokenText(concept.spokenText) === null ? null : (
        <Alert>
          El texto para audio se queda en «{concept.title.trim() || '(sin título)'}». Revísalo.
        </Alert>
      )}
      {canAddConcept ? null : <Alert tone="error">Llegaste al máximo de 5.000 conceptos.</Alert>}
      <div className="dialog__actions">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!canAddConcept}>
          Dividir
        </Button>
      </div>
    </form>
  );
}
