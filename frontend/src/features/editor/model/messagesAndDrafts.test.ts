import { describe, expect, it } from 'vitest';
import { ApiError } from '@/core/http/apiError';
import { createDraftStore } from '@/core/storage/draftStore';
import { concept, topic } from '@/test/outlines';
import { notebookDrafts, outlineOf } from './drafts';
import {
  invalidOutlineMessage,
  isNotebookGone,
  NOTEBOOK_GONE_MESSAGE,
  rejectedOutlineMessage,
} from './errorMessages';

describe('editor error messages', () => {
  it('explains why the outline is not saved', () => {
    expect(invalidOutlineMessage('too-long')).toBe(
      'Este cuaderno superó el límite de 200.000 caracteres. Borra texto para poder guardar.',
    );
    expect(invalidOutlineMessage('too-many-concepts')).toMatch(/5\.000 conceptos/);
    expect(invalidOutlineMessage('too-many-topics')).toMatch(/500 temas/);
    expect(invalidOutlineMessage('invalid-title')).toBe('Corrige el error marcado para guardar.');
    expect(rejectedOutlineMessage('notebook-too-long')).toMatch(/200\.000 caracteres/);
    expect(rejectedOutlineMessage('too-many-concepts')).toMatch(/5\.000 conceptos/);
    expect(rejectedOutlineMessage('invalid-title')).toMatch(/Corrige el error/);
    expect(rejectedOutlineMessage('invalid-structure')).toMatch(/Recarga la página/);
  });

  it('recognizes a notebook that no longer exists', () => {
    expect(
      isNotebookGone(new ApiError({ type: '/errors/not-found', title: 'x', status: 404 })),
    ).toBe(true);
    expect(isNotebookGone(new TypeError('Failed to fetch'))).toBe(false);
    expect(NOTEBOOK_GONE_MESSAGE).toBe('Ese cuaderno ya no existe.');
  });
});

describe('notebook drafts', () => {
  it('keeps the draft of one notebook of one user and checks its shape when loading', () => {
    const store = createDraftStore(localStorage);
    const drafts = notebookDrafts(store, 'ana', 'n-1');
    const topics = [topic('t', concept('a', 'Texto', null))];

    expect(drafts.load()).toBeNull();
    expect(drafts.save({ baseVersion: 2, topics })).toBe(true);
    expect(drafts.load()).toEqual({ baseVersion: 2, topics });
    expect(store.load('ana', 'n-1')?.savedAt).toEqual(expect.any(Number));

    store.save('ana', 'n-1', { baseVersion: 2, topics: [{ id: 't' }], savedAt: 1 });
    expect(drafts.load()).toBeNull();
    drafts.remove();
    expect(store.load('ana', 'n-1')).toBeNull();
  });

  it('accepts only outlines of topics with concepts', () => {
    expect(outlineOf([topic('t', concept('a'))])).not.toBeNull();
    expect(outlineOf('x')).toBeNull();
    expect(outlineOf([null])).toBeNull();
    expect(
      outlineOf([{ id: 't', title: 'T', concepts: [{ id: 'a', title: 'A', text: 1 }] }]),
    ).toBeNull();
    expect(
      outlineOf([
        { id: 't', title: 'T', concepts: [{ id: 'a', title: 'A', text: '', spokenText: 3 }] },
      ]),
    ).toBeNull();
  });
});
