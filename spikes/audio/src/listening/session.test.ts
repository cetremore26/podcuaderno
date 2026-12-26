import { describe, expect, it } from 'vitest';
import { RESULT_COLUMNS } from '../bench/resultsColumns';
import {
  isComplete,
  newSession,
  nextSessionLabel,
  preparationPlan,
  randomCodes,
  sessionRows,
  shuffle,
  type ListeningSession,
  type SampleRef,
} from './session';

/** A small deterministic generator (mulberry32) for the tests. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const VOICES = ['es_ES-davefx-medium', 'es_MX-ald-medium', 'es_ES-sharvard-medium-F'];
const SAMPLES: SampleRef[] = VOICES.flatMap((voice, v) =>
  [1, 2, 3, 4, 5].map((fragment) => ({ code: String(100 + v * 10 + fragment), voice, fragment })),
);

describe('shuffle', () => {
  it('returns a permutation of the items', () => {
    const items = Array.from({ length: 15 }, (_, index) => index);
    for (let seed = 1; seed <= 50; seed++) {
      const order = shuffle(items, seeded(seed));
      expect(order).toHaveLength(items.length);
      expect([...order].sort((a, b) => a - b)).toEqual(items);
    }
  });

  it('gives different orders for different sessions', () => {
    const items = Array.from({ length: 15 }, (_, index) => index);
    expect(shuffle(items, seeded(1))).not.toEqual(shuffle(items, seeded(2)));
  });

  it('uses the browser CSPRNG by default', () => {
    expect(shuffle([1, 2, 3]).sort()).toEqual([1, 2, 3]);
  });
});

describe('randomCodes', () => {
  it('gives distinct three-digit codes', () => {
    const codes = randomCodes(20, seeded(3));
    expect(new Set(codes).size).toBe(20);
    for (const code of codes) expect(code).toMatch(/^[1-9]\d\d$/);
  });
});

describe('randomCodes with exclusions', () => {
  it('never returns a code already in use', () => {
    const used = new Set(Array.from({ length: 890 }, (_, index) => String(index + 100)));
    const codes = randomCodes(10, seeded(4), used);
    expect(codes.sort()).toEqual(Array.from({ length: 10 }, (_, index) => String(index + 990)));
    expect(() => randomCodes(11, seeded(4), used)).toThrow('Demasiadas muestras');
  });
});

describe('preparationPlan', () => {
  const ANCHOR = 'ancla';
  const anchor: SampleRef = { code: '900', voice: ANCHOR, fragment: 2 };

  it('synthesizes every selected voice when nothing is prepared', () => {
    const plan = preparationPlan([], VOICES, 5, ANCHOR);
    expect(plan).toEqual({ keep: [], drop: [], pending: VOICES });
  });

  it('keeps complete voices and resumes with the rest', () => {
    const partial = SAMPLES.filter((s) => s.voice === VOICES[1]).slice(0, 3);
    const existing = [...SAMPLES.filter((s) => s.voice === VOICES[0]), ...partial, anchor];
    const plan = preparationPlan(existing, VOICES, 5, ANCHOR);
    expect(plan.keep).toEqual([...SAMPLES.filter((s) => s.voice === VOICES[0]), anchor]);
    expect(plan.drop).toEqual(partial);
    expect(plan.pending).toEqual([VOICES[1], VOICES[2]]);
  });

  it('drops voices that are no longer selected but never the own recording', () => {
    const plan = preparationPlan([...SAMPLES, anchor], [VOICES[2]], 5, ANCHOR);
    expect(plan.keep).toEqual([...SAMPLES.filter((s) => s.voice === VOICES[2]), anchor]);
    expect(plan.drop).toHaveLength(10);
    expect(plan.pending).toEqual([]);
  });
});

describe('nextSessionLabel', () => {
  it('numbers the sessions apart from the practice ones', () => {
    expect(nextSessionLabel([], false)).toBe('1');
    expect(nextSessionLabel(['1', 'práctica 1', '2'], false)).toBe('3');
    expect(nextSessionLabel(['1', 'práctica 1'], true)).toBe('práctica 2');
  });
});

describe('newSession and sessionRows', () => {
  const answer = (session: ListeningSession): ListeningSession => ({
    ...session,
    answers: Object.fromEntries(
      session.order.map((code, index) => [
        code,
        { quality: ((index % 5) + 1) as 1 | 2 | 3 | 4 | 5, understood: 'sí', comment: ' ' },
      ]),
    ),
    longListening: session.longListening.map((item) => ({ ...item, answer: 'sí' })),
  });

  it('plays every sample once and asks the 20-minute question per voice with new codes', () => {
    const session = newSession(SAMPLES, '1', '2026-12-16', seeded(7));
    expect([...session.order].sort()).toEqual(SAMPLES.map((sample) => sample.code).sort());
    expect(session.longListening.map((item) => item.voice).sort()).toEqual([...VOICES].sort());
    for (const item of session.longListening) {
      expect(SAMPLES.some((sample) => sample.code === item.code)).toBe(false);
    }
    expect(isComplete(session)).toBe(false);
    expect(isComplete(answer(session))).toBe(true);
  });

  it('exports only the protocol columns, without names', () => {
    const rows = sessionRows(answer(newSession(SAMPLES, '2', '2026-12-16', seeded(9))), SAMPLES);
    expect(rows).toHaveLength(SAMPLES.length + VOICES.length);
    for (const row of rows) {
      expect(Object.keys(row)).toEqual([...RESULT_COLUMNS.escucha]);
      expect(JSON.stringify(row)).not.toMatch(/persona|nombre|name/i);
    }
    expect(rows[0].comentario).toBeNull();
    expect(rows.at(-1)).toMatchObject({ estudiaría_20_min: 'sí', calidad: null });
  });
});
