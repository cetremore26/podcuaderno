import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';

interface DragHandleProps {
  readonly id: string;
  /** Title of the topic or concept it moves. */
  readonly title: string;
  readonly activatorRef: (element: HTMLElement | null) => void;
  readonly attributes: DraggableAttributes;
  readonly listeners: DraggableSyntheticListeners;
}

/**
 * The ⠿ handle (sketch B25): only it starts a drag, after a long press on touch screens or with Space on the
 * keyboard, so the rest of the card still scrolls the page.
 */
export function DragHandle({ id, title, activatorRef, attributes, listeners }: DragHandleProps) {
  return (
    <button
      type="button"
      id={id}
      ref={activatorRef}
      className="drag-handle"
      {...attributes}
      {...listeners}
      aria-label={`Mover «${title}»`}
    >
      ⠿
    </button>
  );
}
