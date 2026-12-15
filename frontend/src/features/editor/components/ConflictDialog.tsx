import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';

interface ConflictDialogProps {
  readonly open: boolean;
  readonly onKeepMine: () => void;
  readonly onUseTheirs: () => void;
}

const MUST_CHOOSE = () => undefined;

/** Sketch B27: the notebook was saved in another tab or device; the student chooses which version stays. */
export function ConflictDialog({ open, onKeepMine, onUseTheirs }: ConflictDialogProps) {
  return (
    <Dialog open={open} title="Este cuaderno cambió en otro lugar" onClose={MUST_CHOOSE}>
      <p>Lo editaste en otra pestaña o en otro dispositivo. ¿Qué versión quieres conservar?</p>
      <div className="stack">
        <Button block onClick={onKeepMine}>
          Conservar mis cambios
        </Button>
        <Button variant="secondary" block onClick={onUseTheirs}>
          Usar la otra versión
        </Button>
      </div>
    </Dialog>
  );
}
