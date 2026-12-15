import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type Over,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useMemo, useState, type ReactNode } from 'react';
import { CANCELLED, DRAG_INSTRUCTIONS, dropped, movedOver, pickedUp } from '../model/announcements';
import { dropToMove, type DragItem, type Move } from '../model/dropToMove';
import { findConcept } from '../model/operations';
import type { Outline } from '../model/types';

function itemOf(entry: Pick<Active | Over, 'data'> | null): DragItem | null {
  return (entry?.data.current as DragItem | undefined) ?? null;
}

/** A topic is dropped only on topics; a concept on concepts, or on a topic (for example an empty one). */
const collisionDetection: CollisionDetection = (args) => {
  const dragged = itemOf(args.active);
  const containers = args.droppableContainers.filter(
    (container) => dragged?.type === 'concept' || itemOf(container)?.type === 'topic',
  );
  const filtered = { ...args, droppableContainers: containers };
  const under = pointerWithin(filtered);
  const concepts = under.filter((collision) =>
    containers.some((c) => c.id === collision.id && itemOf(c)?.type === 'concept'),
  );
  if (concepts.length > 0) {
    return concepts;
  }
  return under.length > 0 ? under : closestCenter(filtered);
};

interface SortableOutlineProps {
  readonly topics: Outline;
  readonly onMove: (move: Move) => void;
  readonly children: ReactNode;
}

/**
 * The dnd-kit glue of the editor (ADR-0016): pointer, touch (long press on the handle) and keyboard, with the
 * instructions and announcements in Spanish. What a drop means is decided by the pure model/dropToMove.ts.
 */
export function SortableOutline({ topics, onMove, children }: SortableOutlineProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [dragged, setDragged] = useState<DragItem | null>(null);
  const accessibility = useMemo(
    () => ({
      screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS },
      announcements: {
        onDragStart: ({ active }: { active: Active }) =>
          announce(active, (item) => pickedUp(topics, item)),
        onDragOver: ({ active, over }: { active: Active; over: Over | null }) =>
          announce(active, (item) => movedOver(topics, item, itemOf(over))),
        onDragEnd: ({ active, over }: { active: Active; over: Over | null }) =>
          announce(active, (item) => dropped(topics, item, itemOf(over))),
        onDragCancel: () => CANCELLED,
      },
    }),
    [topics],
  );

  const draggedTitle =
    dragged?.type === 'topic'
      ? topics.find((topic) => topic.id === dragged.id)?.title
      : dragged && findConcept(topics, dragged.id)?.concept.title;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={accessibility}
      onDragStart={({ active }) => setDragged(itemOf(active))}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ active, over }) => {
        setDragged(null);
        const item = itemOf(active);
        const move = item ? dropToMove(topics, item, itemOf(over)) : null;
        if (move) {
          onMove(move);
        }
      }}
    >
      <SortableContext
        items={topics.map((topic) => topic.id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
      <DragOverlay>
        {dragged ? (
          <div className="drag-overlay">
            <span aria-hidden="true">⠿&nbsp;</span>
            {draggedTitle}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function announce(active: Active, text: (item: DragItem) => string): string | undefined {
  const item = itemOf(active);
  return item ? text(item) : undefined;
}
