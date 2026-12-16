import { describe, expect, it } from 'vitest';
import { ResultsStore } from './resultsStore';
import { memoryStore } from './storage';

describe('ResultsStore', () => {
  it('keeps the rows of each kind in order and clears them', () => {
    const results = new ResultsStore(memoryStore());
    results.add('voz', { voz: 'davefx' });
    results.add('m4b', { prueba: 'memoria-15' });
    results.add('voz', { voz: 'ald' });
    expect(results.list('voz')).toEqual([{ voz: 'davefx' }, { voz: 'ald' }]);
    results.clear();
    expect(results.list('voz')).toEqual([]);
  });

  it('updates the most recent matching row only', () => {
    const results = new ResultsStore(memoryStore());
    results.add('m4b', { id: 'a', guardado: null });
    results.add('m4b', { id: 'a', guardado: null });
    results.add('voz', { id: 'a' });
    results.update('m4b', 'id', 'a', { guardado: 'compartir' });
    results.update('m4b', 'id', 'zzz', { guardado: 'nada' });
    expect(results.list('m4b')).toEqual([
      { id: 'a', guardado: null },
      { id: 'a', guardado: 'compartir' },
    ]);
    expect(results.list('voz')).toEqual([{ id: 'a' }]);
  });

  it('survives a corrupt history', () => {
    const store = memoryStore();
    store.setItem('spike-audio.results', 'no es json');
    expect(new ResultsStore(store).list('voz')).toEqual([]);
    store.setItem('spike-audio.results', '{}');
    expect(new ResultsStore(store).list('voz')).toEqual([]);
  });
});
