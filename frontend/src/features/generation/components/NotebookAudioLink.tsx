import { useId } from 'react';
import { Link } from 'react-router';
import { useSession } from '@/features/auth';
import { Button } from '@/shared/components/Button';
import { buttonClassName } from '@/shared/components/buttonClassName';
import { useHasNotebookAudio } from '../hooks/useHasNotebookAudio';

interface NotebookAudioLinkProps {
  readonly notebookId: string;
  /** The editor still has changes the server has not saved. */
  readonly unsaved: boolean;
  /** Some concept has something to listen to. */
  readonly hasText: boolean;
}

/**
 * B34: from the editor to the audio of the notebook. The audio uses the last saved version, so the
 * link waits for the changes to be saved (ADR-0021 §13).
 */
export function NotebookAudioLink({ notebookId, unsaved, hasText }: NotebookAudioLinkProps) {
  const hintId = useId();
  const subject = useSession()?.subject ?? '';
  const hasAudio = useHasNotebookAudio(subject, notebookId);
  const label = hasAudio ? 'Audio del cuaderno' : 'Generar el audio';
  let hint: string | null = null;
  if (unsaved) hint = 'Espera a que se guarden tus cambios.';
  else if (!hasText && !hasAudio)
    hint = 'Escribe el texto de algún concepto para generar el audio.';

  if (hint) {
    return (
      <div>
        <Button block disabled aria-describedby={hintId}>
          {label} <span aria-hidden="true">→</span>
        </Button>
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      </div>
    );
  }
  return (
    <Link
      className={buttonClassName('primary', true)}
      to={`/cuadernos/${encodeURIComponent(notebookId)}/audio`}
    >
      {label} <span aria-hidden="true">→</span>
    </Link>
  );
}
