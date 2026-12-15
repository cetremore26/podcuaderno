import { afterEach, describe, expect, it } from 'vitest';
import { clearEditorDrafts, hasEditorDrafts } from './index';

describe('editor drafts of a user', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('tells whether the user has unsaved changes on this device and forgets them', () => {
    localStorage.setItem('podcuaderno:draft:ana:n-1', '{}');

    expect(hasEditorDrafts('ana')).toBe(true);
    expect(hasEditorDrafts('luis')).toBe(false);
    clearEditorDrafts('ana');
    expect(hasEditorDrafts('ana')).toBe(false);
  });
});
