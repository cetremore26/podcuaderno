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
  type KeyboardCoordinateGetter,
  type Over,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CANCELLED, DRAG_INSTRUCTIONS, dropped, movedOver, pickedUp } from '../model/announcements';
import { dropToMove, type DragItem, type Move } from '../model/dropToMove';
import { findConcept } from '../model/operations';
import type { Outline } from '../model/types';

/** A drag starts after a long press on touch screens, so the page still scrolls (ADR-0016). */
const POINTER = { activationConstraint: { delay: 200, tolerance: 8 } };

function itemOf(entry: Pick<Active | Over, 'data'> | null): DragItem | null {
  return (entry?.data.current as DragItem | undefined) ?? null;
}

/** A topic is dropped only on topics; a concept on concepts, or on a topic (for example an empty one). */
const pointerCollisions: CollisionDetection = (args) => {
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

/** Where the arrows of the keyboard took the dragged item; null when it has not moved with them. */
class KeyboardTarget {
  private place: UniqueIdentifier | null = null;

  get(): UniqueIdentifier | null {
    return this.place;
  }

  set(place: UniqueIdentifier): void {
    this.place = place;
  }

  reset(): void {
    this.place = null;
  }
}

/**
 * The places the arrows go through, in order: the concepts, and the end of each topic (also of an empty one), or
 * the topics when a topic is dragged.
 */
function keyboardPlaces(
  dragged: DragItem,
  { droppableRects, droppableContainers }: Parameters<KeyboardCoordinateGetter>[1]['context'],
) {
  return droppableContainers
    .getEnabled()
    .flatMap((container) => {
      const item = itemOf(container);
      const rect = droppableRects.get(container.id);
      if (!item || !rect || (dragged.type === 'topic' && item.type !== 'topic')) {
        return [];
      }
      const endOfTopic = dragged.type === 'concept' && item.type === 'topic';
      return [{ id: container.id, rect, endOfTopic, order: endOfTopic ? rect.bottom : rect.top }];
    })
    .sort((a, b) => a.order - b.order);
}

/**
 * The arrows move to the next place of the outline, one by one, even when an open concept in between is tall (the
 * default getter of dnd-kit jumps over it). The place is kept in the target, which decides the collision.
 */
function keyboardCoordinates(target: KeyboardTarget): KeyboardCoordinateGetter {
  return (event, args) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.code];
    const { active, over, collisionRect } = args.context;
    const dragged = itemOf(active);
    if (step === undefined || !dragged || !collisionRect) {
      return sortableKeyboardCoordinates(event, args);
    }
    event.preventDefault();
    const places = keyboardPlaces(dragged, args.context);
    const current = places.findIndex(
      (place) => place.id === (target.get() ?? over?.id ?? dragged.id),
    );
    const next = places[current + step];
    if (current < 0 || !next) {
      return undefined;
    }
    target.set(next.id);
    const top = next.endOfTopic ? next.rect.bottom - collisionRect.height : next.rect.top;
    return { x: next.rect.left, y: top };
  };
}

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
  // Not a ref: dnd-kit calls the getter and the collision detection outside of rendering.
  const [keyboardTarget] = useState(() => new KeyboardTarget());
  const keyboard = useMemo(
    () => ({ coordinateGetter: keyboardCoordinates(keyboardTarget) }),
    [keyboardTarget],
  );
  const collisionDetection = useCallback<CollisionDetection>(
    (args) => {
      const place = keyboardTarget.get();
      return args.pointerCoordinates === null && place !== null
        ? [{ id: place }]
        : pointerCollisions(args);
    },
    [keyboardTarget],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, POINTER),
    useSensor(KeyboardSensor, keyboard),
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
      onDragStart={({ active }) => {
        keyboardTarget.reset();
        setDragged(itemOf(active));
      }}
      onDragCancel={() => {
        keyboardTarget.reset();
        setDragged(null);
      }}
      onDragEnd={({ active, over }) => {
        keyboardTarget.reset();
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
