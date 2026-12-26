import { beforeEach, describe, expect, it } from 'vitest';
import { GenerationJournal, journalKey } from './generationJournal';

describe('GenerationJournal', () => {
  beforeEach(() => localStorage.clear());

  const journal = () => new GenerationJournal('u1', 'n1');

  it('keeps one entry per user and notebook', () => {
    journal().started('F3', 1);
    expect(localStorage.getItem(journalKey('u1', 'n1'))).toContain('"running"');
    expect(new GenerationJournal('u2', 'n1').read()).toBeNull();
    expect(journal().read()).toEqual({
      state: 'running',
      voice: 'F3',
      speed: 1,
      segment: null,
      interruptions: 0,
    });
  });

  it('resumes by itself after the tab closed while generating', () => {
    expect(journal().recover()).toEqual({ kind: 'none' });
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    expect(journal().recover()).toEqual({ kind: 'resume' });
    expect(journal().read()?.interruptions).toBe(1);
  });

  it('waits for the user after a pause', () => {
    journal().started('F3', 1);
    journal().paused();
    expect(journal().recover()).toEqual({ kind: 'paused' });
    expect(journal().read()?.state).toBe('paused');
  });

  it('stops resuming after two closes in a row on the same segment', () => {
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    expect(journal().recover().kind).toBe('resume');
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    expect(journal().recover()).toEqual({ kind: 'stuck', segment: 'k1' });
    // Reloading again does not count a third close, and still waits.
    expect(journal().recover()).toEqual({ kind: 'stuck', segment: 'k1' });
    // «Seguir generando» tries that segment once more.
    journal().started('F3', 1);
    expect(journal().read()).toMatchObject({ state: 'running', segment: 'k1', interruptions: 2 });
  });

  it('forgets the closes once a segment gets through', () => {
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    journal().recover();
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    journal().segmentStarted('k2');
    expect(journal().read()?.interruptions).toBe(0);
    expect(journal().recover().kind).toBe('resume');
  });

  it('is cleared when the generation finishes, and ignores what it cannot read', () => {
    journal().started('F3', 1);
    journal().finished();
    expect(journal().read()).toBeNull();
    journal().segmentStarted('k1');
    journal().paused();
    expect(journal().read()).toBeNull();
    for (const stored of [
      '{',
      '{"state":"otro"}',
      '[]',
      'null',
      '{"state":"paused","voice":"F3","speed":1,"segment":3,"interruptions":0}',
    ]) {
      localStorage.setItem(journalKey('u1', 'n1'), stored);
      expect(journal().read(), stored).toBeNull();
    }
  });

  it('resumes without counting a close after the user went to another page', () => {
    journal().started('F3', 1);
    journal().segmentStarted('k1');
    journal().left();
    expect(journal().recover()).toEqual({ kind: 'resume' });
    expect(journal().read()).toMatchObject({ state: 'left', interruptions: 0 });
    journal().paused();
    journal().left();
    expect(journal().read()?.state).toBe('paused');
  });
});
