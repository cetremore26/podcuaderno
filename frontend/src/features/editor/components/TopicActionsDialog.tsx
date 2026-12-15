import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';
import { TextField } from '@/shared/components/TextField';
import { topicTitleSchema, type TopicTitleValues } from '../model/schemas';
import type { EditableTopic } from '../model/types';

interface TopicActionsDialogProps {
  readonly topic: EditableTopic | null;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly onRename: (topic: EditableTopic) => void;
  readonly onDelete: (topic: EditableTopic) => void;
  readonly onClose: () => void;
}

/** Actions of a topic (sketch B28). */
export function TopicActionsDialog({
  topic,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onRename,
  onDelete,
  onClose,
}: TopicActionsDialogProps) {
  return (
    <Dialog
      open={topic !== null}
      title={topic ? `Acciones de «${topic.title.trim() || '(sin título)'}»` : ''}
      onClose={onClose}
    >
      {topic ? (
        <div className="stack">
          <Button variant="secondary" block onClick={() => onRename(topic)}>
            Cambiar nombre
          </Button>
          <Button variant="secondary" block disabled={isFirst} onClick={onMoveUp}>
            Subir
          </Button>
          <Button variant="secondary" block disabled={isLast} onClick={onMoveDown}>
            Bajar
          </Button>
          <Button variant="danger" block onClick={() => onDelete(topic)}>
            Eliminar tema
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      ) : null}
    </Dialog>
  );
}

interface RenameTopicDialogProps {
  readonly topic: EditableTopic | null;
  readonly onSubmit: (title: string) => void;
  readonly onClose: () => void;
}

/** "Cambiar nombre" of a topic, with the validation of sketch B8. */
export function RenameTopicDialog({ topic, onSubmit, onClose }: RenameTopicDialogProps) {
  return (
    <Dialog open={topic !== null} title="Cambiar nombre" onClose={onClose}>
      {topic ? (
        <RenameForm initialTitle={topic.title} onSubmit={onSubmit} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}

function RenameForm({
  initialTitle,
  onSubmit,
  onClose,
}: {
  readonly initialTitle: string;
  readonly onSubmit: (title: string) => void;
  readonly onClose: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TopicTitleValues>({
    resolver: zodResolver(topicTitleSchema),
    defaultValues: { title: initialTitle },
  });

  return (
    <form className="stack" noValidate onSubmit={handleSubmit((values) => onSubmit(values.title))}>
      <TextField
        label="Nombre del tema"
        autoComplete="off"
        error={errors.title?.message}
        {...register('title')}
      />
      <div className="dialog__actions">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
