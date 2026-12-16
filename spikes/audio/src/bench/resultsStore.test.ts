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

  it('survives a corrupt history', () => {
    const store = memoryStore();
    store.setItem('spike-audio.results', 'no es json');
    expect(new ResultsStore(store).list('voz')).toEqual([]);
    store.setItem('spike-audio.results', '{}');
    expect(new ResultsStore(store).list('voz')).toEqual([]);
  });
});
