import { useCallback, useMemo, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import type { ChangeKind } from '../model/autosave';
import type { EditableNotebook, Outline } from '../model/types';
import { measure } from '../model/validation';
import { useAutosave } from './useAutosave';

/**
 * The outline being edited and its save status. Every change goes through {@link apply} with one of the pure
 * operations of model/operations.ts; text changes wait for a pause in the typing, structure changes are saved at
 * once (ADR-0015).
 */
export function useEditor(notebook: EditableNotebook) {
  // The notebook as it was opened: later reads of the query never replace what is being edited.
  const [opened] = useState(notebook);
  const subject = useSession()?.subject ?? '';
  const { status, queueRef } = useAutosave(opened, subject);
  const [topics, setTopics] = useState<Outline>(opened.topics);
  const current = useRef<Outline>(opened.topics);

  const apply = useCallback(
    (change: (topics: Outline) => Outline, kind: ChangeKind) => {
      const next = change(current.current);
      if (next === current.current) {
        return;
      }
      current.current = next;
      setTopics(next);
      queueRef.current?.change(next, kind);
    },
    [queueRef],
  );

  const size = useMemo(() => measure(topics), [topics]);

  return { title: opened.title, topics, size, status, apply };
}
