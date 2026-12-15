import { useCallback, useMemo, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { draftOutcome, type ChangeKind } from '../model/autosave';
import type { EditableNotebook, Outline } from '../model/types';
import { measure } from '../model/validation';
import { openNotebook, useAutosave } from './useAutosave';

/**
 * The outline being edited and its save status. Every change goes through {@link apply} with one of the pure
 * operations of model/operations.ts; text changes wait for a pause in the typing, structure changes are saved at
 * once (ADR-0015). It starts from the draft this device kept, when there is one.
 */
export function useEditor(notebook: EditableNotebook) {
  const subject = useSession()?.subject ?? '';
  // The notebook as it was opened: later reads of the query never replace what is being edited.
  const [opened] = useState(() => openNotebook(notebook, subject));
  const { status, queueRef } = useAutosave(opened, subject);
  const recovered =
    opened.draft !== null && draftOutcome(opened.notebook, opened.draft) === 'applied';
  const initial = opened.draft?.topics ?? opened.notebook.topics;
  const [topics, setTopics] = useState<Outline>(initial);
  const current = useRef<Outline>(initial);

  const show = useCallback((next: Outline) => {
    current.current = next;
    setTopics(next);
  }, []);

  const apply = useCallback(
    (change: (topics: Outline) => Outline, kind: ChangeKind) => {
      const next = change(current.current);
      if (next !== current.current) {
        show(next);
        queueRef.current?.change(next, kind);
      }
    },
    [queueRef, show],
  );

  /** Conflict: these changes replace the version saved elsewhere. */
  const keepMine = useCallback(() => queueRef.current?.keepMine(), [queueRef]);

  /** Conflict: drops these changes and shows the version saved elsewhere. */
  const keepTheirs = useCallback(() => {
    const theirs = queueRef.current?.takeTheirs();
    if (theirs) {
      show(theirs);
    }
  }, [queueRef, show]);

  const size = useMemo(() => measure(topics), [topics]);

  return {
    title: opened.notebook.title,
    topics,
    size,
    status,
    recovered,
    apply,
    keepMine,
    keepTheirs,
  };
}
