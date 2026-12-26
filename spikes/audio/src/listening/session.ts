import type { Row } from '../bench/resultsTable';

/** A random number in [0, 1); injected so the tests are deterministic. */
export type RandomSource = () => number;

/** Uniform random numbers from the browser's CSPRNG. */
export const cryptoRandom: RandomSource = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] / 0x1_0000_0000;

/** Fisher–Yates: a new array with the same items in a uniformly random order. */
export function shuffle<T>(items: readonly T[], random: RandomSource = cryptoRandom): T[] {
  const out = [...items];
  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [out[index], out[other]] = [out[other], out[index]];
  }
  return out;
}

/**
 * `count` distinct three-digit codes (100 to 999), so a code says nothing about the voice.
 * Codes in `exclude` (already in use) are never returned.
 */
export function randomCodes(
  count: number,
  random: RandomSource = cryptoRandom,
  exclude: ReadonlySet<string> = new Set(),
): string[] {
  const free = Array.from({ length: 900 }, (_, index) => String(index + 100)).filter(
    (code) => !exclude.has(code),
  );
  if (count > free.length) throw new Error('Demasiadas muestras');
  return shuffle(free, random).slice(0, count);
}

/** A generated sample: which voice read which fragment. The page never shows this until the end. */
export interface SampleRef {
  readonly code: string;
  readonly voice: string;
  readonly fragment: number;
  /** MIME type of the stored file (WAV for synthesized samples). */
  readonly mime?: string;
}

/** What «Preparar muestras» keeps, deletes and still has to synthesize. */
export interface PreparationPlan {
  /** Samples of selected voices that already have every fragment, plus the kept extras. */
  readonly keep: SampleRef[];
  /** Samples of voices no longer selected, and of voices left half done by an interrupted run. */
  readonly drop: SampleRef[];
  /** Selected voices still to synthesize, in the order they were selected. */
  readonly pending: string[];
}

/**
 * Lets the preparation resume after Safari runs out of memory: a page reload frees it, and the
 * next run only synthesizes the voices that are not complete yet. Samples of `alwaysKeep`
 * (the evaluator's own recording) are never touched.
 */
export function preparationPlan(
  existing: readonly SampleRef[],
  selected: readonly string[],
  fragmentCount: number,
  alwaysKeep: string,
): PreparationPlan {
  const fragmentsOf = new Map<string, Set<number>>();
  for (const sample of existing) {
    const fragments = fragmentsOf.get(sample.voice) ?? new Set<number>();
    fragments.add(sample.fragment);
    fragmentsOf.set(sample.voice, fragments);
  }
  const complete = (voice: string) => (fragmentsOf.get(voice)?.size ?? 0) >= fragmentCount;
  const wanted = new Set(selected);
  const keeps = (sample: SampleRef) =>
    sample.voice === alwaysKeep || (wanted.has(sample.voice) && complete(sample.voice));
  return {
    keep: existing.filter(keeps),
    drop: existing.filter((sample) => !keeps(sample)),
    pending: selected.filter((voice) => !complete(voice)),
  };
}

export type Understood = 'sí' | 'casi todo' | 'no';

export interface SampleAnswer {
  readonly quality: 1 | 2 | 3 | 4 | 5;
  readonly understood: Understood;
  readonly comment?: string;
}

/** One listening session of the single evaluator (the plan had three people: see the README). */
export interface ListeningSession {
  /** "1", "2"… or "práctica 1" (a practice session does not count). */
  readonly label: string;
  readonly date: string;
  /** Codes in the order this session plays them. */
  readonly order: string[];
  readonly answers: Record<string, SampleAnswer>;
  /** «¿Estudiarías 20 minutos seguidos con esta voz?»: one new code per voice. */
  readonly longListening: { code: string; voice: string; fragment: number; answer?: 'sí' | 'no' }[];
  /** Set when the rows were saved to "Resultados". */
  readonly finished?: boolean;
}

/** Next label: sessions that count are numbered apart from practice sessions. */
export function nextSessionLabel(existing: readonly string[], practice: boolean): string {
  const prefix = practice ? 'práctica ' : '';
  const used = existing
    .filter((label) => (practice ? label.startsWith(prefix) : /^\d+$/.test(label)))
    .map((label) => Number(label.slice(prefix.length)));
  return `${prefix}${Math.max(0, ...used) + 1}`;
}

/** A new session: its own random order and, for the last question, new codes for each voice. */
export function newSession(
  samples: readonly SampleRef[],
  label: string,
  date: string,
  random: RandomSource = cryptoRandom,
): ListeningSession {
  const voices = shuffle([...new Set(samples.map((sample) => sample.voice))], random);
  const taken = new Set(samples.map((sample) => sample.code));
  const codes = randomCodes(900, random).filter((code) => !taken.has(code));
  const longListening = voices.map((voice, index) => {
    const own = samples.filter((sample) => sample.voice === voice);
    const pick = own[Math.floor(random() * own.length)];
    return { code: codes[index], voice, fragment: pick.fragment };
  });
  return {
    label,
    date,
    order: shuffle(
      samples.map((sample) => sample.code),
      random,
    ),
    answers: {},
    longListening,
  };
}

/** True when every sample and every voice has an answer. */
export function isComplete(session: ListeningSession): boolean {
  return (
    session.order.every((code) => session.answers[code]) &&
    session.longListening.every((item) => item.answer)
  );
}

/**
 * The rows of "Resultados" for a finished session: one per sample and one per voice for the
 * 20-minute question. Only the columns of the protocol: no name or other personal data.
 */
export function sessionRows(session: ListeningSession, samples: readonly SampleRef[]): Row[] {
  const byCode = new Map(samples.map((sample) => [sample.code, sample]));
  const rows: Row[] = session.order.map((code, index) => {
    const sample = byCode.get(code);
    const answer = session.answers[code];
    return {
      sesión: session.label,
      fecha: session.date,
      muestra: `${index + 1} (código ${code})`,
      fragmento: sample?.fragment ?? null,
      calidad: answer?.quality ?? null,
      entendí: answer?.understood ?? null,
      estudiaría_20_min: null,
      comentario: answer?.comment?.trim() || null,
      voz: sample?.voice ?? null,
    };
  });
  for (const item of session.longListening) {
    rows.push({
      sesión: session.label,
      fecha: session.date,
      muestra: `20 min (código ${item.code})`,
      fragmento: item.fragment,
      calidad: null,
      entendí: null,
      estudiaría_20_min: item.answer ?? null,
      comentario: null,
      voz: item.voice,
    });
  }
  return rows;
}
