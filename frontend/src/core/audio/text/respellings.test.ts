import { describe, expect, it } from 'vitest';
import { RESPELLINGS, respell } from './respellings';

describe('respell', () => {
  it('respells the anglicisms that sounded wrong in the spike (ADR-0018)', () => {
    expect(respell('Aprendimos a usar Git.')).toBe('Aprendimos a usar Guit.');
    expect(respell('El deadline era el viernes.')).toBe('El dédlain era el viernes.');
    expect(respell('Cada commit y cada pull request.')).toBe('Cada cómit y cada pul ricuést.');
  });

  it('keeps the hiatus of «Lucía» (ADR-0018)', () => {
    expect(respell('Lucía preparaba un café.')).toBe('Lucíya preparaba un café.');
  });

  it('ignores case, keeps the capital and matches whole words only', () => {
    expect(respell('GIT y git')).toBe('Guit y guit');
    expect(respell('Deadline')).toBe('Dédlain');
    expect(respell('legitimo, digital, sprints')).toBe('legitimo, digital, sprints');
    expect(respell('un e-mail')).toBe('un imeil');
    expect(respell('mi GitHub')).toBe('mi Guit jab');
  });

  it('has lowercase keys only', () => {
    for (const word of Object.keys(RESPELLINGS)) {
      expect(word).toBe(word.toLocaleLowerCase('es'));
    }
  });
});
