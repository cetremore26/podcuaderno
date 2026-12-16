import { describe, expect, it } from 'vitest';
import { describeInterruption, RunJournal } from './runJournal';
import { memoryStore } from './storage';

describe('RunJournal', () => {
  it('reports a run that never finished, once', () => {
    const store = memoryStore();
    const journal = new RunJournal(store);
    journal.start('Voz davefx', 60, new Date('2026-12-15T10:00:00Z'));
    journal.step(12, 'concepto 13');

    const reloaded = new RunJournal(store);
    const record = reloaded.takeInterrupted();
    expect(record).toMatchObject({
      label: 'Voz davefx',
      total: 60,
      done: 12,
      detail: 'concepto 13',
    });
    expect(describeInterruption(record!)).toContain('paso 12 de 60');
    expect(reloaded.takeInterrupted()).toBeNull();
  });

  it('forgets a run that finished', () => {
    const store = memoryStore();
    const journal = new RunJournal(store);
    journal.start('M4B', 3);
    journal.finish();
    expect(new RunJournal(store).takeInterrupted()).toBeNull();
  });

  it('ignores steps without a run and corrupt records', () => {
    const store = memoryStore();
    const journal = new RunJournal(store);
    journal.step(1, 'nada');
    expect(journal.takeInterrupted()).toBeNull();
    store.setItem('spike-audio.run-in-progress', '{roto');
    expect(journal.takeInterrupted()).toBeNull();
  });
});
