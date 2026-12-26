import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { textToListen } from '@/core/audio/script/textToListen';
import { NotebookAudioLink } from '@/features/generation';
import { Alert } from '@/shared/components/Alert';
import { Button } from '@/shared/components/Button';
import { useEditor } from '../hooks/useEditor';
import {
  ADD_TOPIC_ID,
  conceptActionsId,
  conceptHandleId,
  conceptSplitId,
  conceptTextId,
  conceptTitleId,
  topicActionsId,
  topicHandleId,
  topicHeadingId,
} from '../model/domIds';
import { applyMove, type Move } from '../model/dropToMove';
import { focusAfterDeletingConcept, focusAfterDeletingTopic } from '../model/focus';
import { newId } from '../model/newId';
import {
  addConcept,
  addTopic,
  deleteConcept,
  deleteTopic,
  editConcept,
  findConcept,
  hasContent,
  mergeWithNext,
  moveConcept,
  moveTopic,
  renameTopic,
  splitConcept,
} from '../model/operations';
import { conceptPlace, topicPlace } from '../model/places';
import { deleteTopicMessage, formatEditorSummary } from '../model/summary';
import type { EditableNotebook, Outline } from '../model/types';
import { canAddConcept, canAddTopic } from '../model/validation';
import { ConceptActionsDialog } from './ConceptActionsDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { ConflictDialog } from './ConflictDialog';
import { EditorTopic, type ConceptHandlers } from './EditorTopic';
import { NotebookGone } from './NotebookGone';
import { SaveStatus } from './SaveStatus';
import { SortableOutline } from './SortableOutline';
import { SplitConceptDialog } from './SplitConceptDialog';
import { RenameTopicDialog, TopicActionsDialog } from './TopicActionsDialog';

type EditorDialog =
  | {
      readonly kind: 'concept-actions' | 'delete-concept' | 'merge-concept';
      readonly id: string;
    }
  | { readonly kind: 'split-concept'; readonly id: string; readonly offset: number }
  | { readonly kind: 'topic-actions' | 'rename-topic' | 'delete-topic'; readonly id: string }
  | null;

function titleOf(item: { readonly title: string } | null | undefined): string {
  return item?.title.trim() || '(sin título)';
}

/** The editor of a notebook (HU-11, sketches B22 to B28): every change is saved automatically. */
export function NotebookEditor({ notebook }: { readonly notebook: EditableNotebook }) {
  const { title, topics, size, status, recovered, apply, keepMine, keepTheirs } =
    useEditor(notebook);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [dialog, setDialog] = useState<EditorDialog>(null);
  const focusTarget = useRef<string | null>(null);

  // After an action the focus goes back to the part it acted on (sketch B24).
  useEffect(() => {
    if (focusTarget.current) {
      document.getElementById(focusTarget.current)?.focus();
      focusTarget.current = null;
    }
  });

  function closeDialog(focusId?: string) {
    focusTarget.current = focusId ?? null;
    setDialog(null);
  }

  function toggle(conceptId: string) {
    setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(conceptId)) {
        next.add(conceptId);
      }
      return next;
    });
  }

  const conceptHandlers: ConceptHandlers = {
    isOpen: (conceptId) => open.has(conceptId),
    onToggle: toggle,
    onActions: (conceptId) => setDialog({ kind: 'concept-actions', id: conceptId }),
    onEdit: (conceptId, changes) => apply((t) => editConcept(t, conceptId, changes), 'text'),
    onSplit: (conceptId, offset) => setDialog({ kind: 'split-concept', id: conceptId, offset }),
  };

  function addConceptTo(topicId: string) {
    const id = newId();
    apply((t) => addConcept(t, topicId, id), 'structure');
    setOpen((previous) => new Set(previous).add(id));
    focusTarget.current = conceptTitleId(id);
  }

  function addNewTopic() {
    const id = newId();
    apply((t) => addTopic(t, id), 'structure');
    focusTarget.current = topicHeadingId(id);
  }

  /** Moves with the buttons of the actions dialogs (ADR-0016); the focus goes to the moved item's handle. */
  function moveAndClose(change: (topics: Outline) => Outline, focusId: string) {
    apply(change, 'structure');
    closeDialog(focusId);
  }

  function moveByDrop(move: Move) {
    apply((t) => applyMove(t, move), 'structure');
    focusTarget.current =
      move.type === 'topic' ? topicHandleId(move.topicId) : conceptHandleId(move.conceptId);
  }

  function removeConcept(conceptId: string) {
    const focusId = focusAfterDeletingConcept(topics, conceptId);
    apply((t) => deleteConcept(t, conceptId), 'structure');
    closeDialog(focusId);
  }

  function mergeConcept(conceptId: string) {
    apply((t) => mergeWithNext(t, conceptId), 'structure');
    closeDialog(conceptHandleId(conceptId));
  }

  /** The new concept stays open with the focus on its text (sketch B26). */
  function split(conceptId: string, offset: number, newTitle: string) {
    const id = newId();
    apply((t) => splitConcept(t, conceptId, offset, newTitle, id), 'structure');
    setOpen((previous) => new Set(previous).add(id));
    closeDialog(conceptTextId(id));
  }

  function removeTopic(topicId: string) {
    const focusId = focusAfterDeletingTopic(topics, topicId);
    apply((t) => deleteTopic(t, topicId), 'structure');
    closeDialog(focusId);
  }

  const placeOfConcept =
    dialog?.kind === 'concept-actions' ||
    dialog?.kind === 'delete-concept' ||
    dialog?.kind === 'merge-concept'
      ? conceptPlace(topics, dialog.id)
      : null;
  const dialogConcept = placeOfConcept?.concept ?? null;
  const splitting =
    dialog?.kind === 'split-concept' ? (findConcept(topics, dialog.id)?.concept ?? null) : null;
  const placeOfTopic = dialog ? topicPlace(topics, dialog.id) : null;
  const dialogTopic = placeOfTopic?.topic ?? null;

  if (status.state === 'gone') {
    // Deleted in another tab or device: the unsaved changes go with it (sketch B27).
    return <NotebookGone />;
  }

  return (
    <>
      <div className="editor__bar">
        <Link to="/cuadernos">
          <span aria-hidden="true">←&nbsp;</span>Mis cuadernos
        </Link>
        <SaveStatus status={status} />
      </div>
      <h1 className="notebook-page__title">{title}</h1>
      {recovered ? (
        <Alert>Recuperamos cambios que no se habían guardado. Los estamos guardando.</Alert>
      ) : null}
      <p className="muted">{formatEditorSummary(size)}</p>
      <NotebookAudioLink
        notebookId={notebook.id}
        unsaved={status.state !== 'saved'}
        hasText={topics.some((topic) =>
          topic.concepts.some((concept) => textToListen(concept).trim() !== ''),
        )}
      />
      {topics.length === 0 ? (
        <p>Este cuaderno todavía no tiene temas.</p>
      ) : (
        <p className="muted">
          Toca un concepto para editarlo. Mantén presionada <span aria-hidden="true">⠿</span>
          <span className="visually-hidden">la manija</span> para moverlo.
        </p>
      )}
      <SortableOutline topics={topics} onMove={moveByDrop}>
        <div className="editor-outline">
          {topics.map((topic) => (
            <EditorTopic
              key={topic.id}
              topic={topic}
              canAddConcept={canAddConcept(size)}
              concepts={conceptHandlers}
              onActions={() => setDialog({ kind: 'topic-actions', id: topic.id })}
              onAddConcept={() => addConceptTo(topic.id)}
            />
          ))}
        </div>
      </SortableOutline>
      {canAddConcept(size) ? null : (
        <p className="field__hint">Llegaste al máximo de 5.000 conceptos.</p>
      )}
      <Button
        variant="secondary"
        block
        id={ADD_TOPIC_ID}
        disabled={!canAddTopic(size)}
        onClick={addNewTopic}
      >
        <span aria-hidden="true">+&nbsp;</span>Agregar tema
      </Button>
      {canAddTopic(size) ? null : <p className="field__hint">Llegaste al máximo de 500 temas.</p>}

      <ConflictDialog
        open={status.state === 'conflict'}
        onKeepMine={keepMine}
        onUseTheirs={keepTheirs}
      />
      <ConceptActionsDialog
        place={dialog?.kind === 'concept-actions' ? placeOfConcept : null}
        onMoveUp={() =>
          placeOfConcept &&
          moveAndClose(
            (t) =>
              moveConcept(
                t,
                placeOfConcept.concept.id,
                placeOfConcept.topicId,
                placeOfConcept.index - 1,
              ),
            conceptHandleId(placeOfConcept.concept.id),
          )
        }
        onMoveDown={() =>
          placeOfConcept &&
          moveAndClose(
            (t) =>
              moveConcept(
                t,
                placeOfConcept.concept.id,
                placeOfConcept.topicId,
                placeOfConcept.index + 1,
              ),
            conceptHandleId(placeOfConcept.concept.id),
          )
        }
        onMoveToTopic={(topicId) =>
          placeOfConcept &&
          moveAndClose(
            (t) => moveConcept(t, placeOfConcept.concept.id, topicId, Number.MAX_SAFE_INTEGER),
            conceptHandleId(placeOfConcept.concept.id),
          )
        }
        onMerge={() => dialog && setDialog({ kind: 'merge-concept', id: dialog.id })}
        onDelete={(concept) => {
          if (hasContent(concept)) {
            setDialog({ kind: 'delete-concept', id: concept.id });
          } else {
            removeConcept(concept.id);
          }
        }}
        onClose={() => closeDialog(dialog ? conceptActionsId(dialog.id) : undefined)}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete-concept' && dialogConcept !== null}
        title={`¿Eliminar «${dialogConcept?.title.trim() ?? ''}»?`}
        message="Se borra su texto. No se puede deshacer."
        confirmLabel="Eliminar"
        danger
        onConfirm={() => dialog && removeConcept(dialog.id)}
        onClose={() => closeDialog(dialog ? conceptActionsId(dialog.id) : undefined)}
      />
      <ConfirmDialog
        open={dialog?.kind === 'merge-concept' && (placeOfConcept?.next ?? null) !== null}
        title="¿Unir con el siguiente?"
        message={`«${titleOf(placeOfConcept?.next)}» se agregará al final de «${titleOf(dialogConcept)}».`}
        confirmLabel="Unir"
        onConfirm={() => dialog && mergeConcept(dialog.id)}
        onClose={() => closeDialog(dialog ? conceptActionsId(dialog.id) : undefined)}
      />
      <SplitConceptDialog
        split={
          splitting && dialog?.kind === 'split-concept'
            ? { concept: splitting, offset: dialog.offset }
            : null
        }
        canAddConcept={canAddConcept(size)}
        onSubmit={(newTitle) =>
          dialog?.kind === 'split-concept' && split(dialog.id, dialog.offset, newTitle)
        }
        onClose={() => closeDialog(dialog ? conceptSplitId(dialog.id) : undefined)}
      />
      <TopicActionsDialog
        topic={dialog?.kind === 'topic-actions' ? dialogTopic : null}
        isFirst={placeOfTopic?.isFirst ?? true}
        isLast={placeOfTopic?.isLast ?? true}
        onMoveUp={() =>
          placeOfTopic &&
          moveAndClose(
            (t) => moveTopic(t, placeOfTopic.topic.id, placeOfTopic.index - 1),
            topicHandleId(placeOfTopic.topic.id),
          )
        }
        onMoveDown={() =>
          placeOfTopic &&
          moveAndClose(
            (t) => moveTopic(t, placeOfTopic.topic.id, placeOfTopic.index + 1),
            topicHandleId(placeOfTopic.topic.id),
          )
        }
        onRename={(topic) => setDialog({ kind: 'rename-topic', id: topic.id })}
        onDelete={(topic) => setDialog({ kind: 'delete-topic', id: topic.id })}
        onClose={() => closeDialog(dialog ? topicActionsId(dialog.id) : undefined)}
      />
      <RenameTopicDialog
        topic={dialog?.kind === 'rename-topic' ? dialogTopic : null}
        onSubmit={(newTitle) => {
          if (dialog) {
            apply((t) => renameTopic(t, dialog.id, newTitle), 'structure');
            closeDialog(topicActionsId(dialog.id));
          }
        }}
        onClose={() => closeDialog(dialog ? topicActionsId(dialog.id) : undefined)}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete-topic' && dialogTopic !== null}
        title={`¿Eliminar «${dialogTopic?.title.trim() ?? ''}»?`}
        message={deleteTopicMessage(dialogTopic?.concepts.length ?? 0)}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => dialog && removeTopic(dialog.id)}
        onClose={() => closeDialog(dialog ? topicActionsId(dialog.id) : undefined)}
      />
    </>
  );
}
