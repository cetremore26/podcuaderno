import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';

interface DeleteAudioDialogProps {
  readonly open: boolean;
  readonly notebookTitle: string;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** B38: «Cancelar» is the first focusable element, so it gets the initial focus. */
export function DeleteAudioDialog({
  open,
  notebookTitle,
  onConfirm,
  onClose,
}: DeleteAudioDialogProps) {
  return (
    <Dialog
      open={open}
      title={`¿Borrar el audio de «${notebookTitle}» de este dispositivo?`}
      onClose={onClose}
    >
      <p>Tus apuntes no se borran. Para escucharlo otra vez tendrás que generarlo.</p>
      <div className="dialog__actions">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Borrar
        </Button>
      </div>
    </Dialog>
  );
}
