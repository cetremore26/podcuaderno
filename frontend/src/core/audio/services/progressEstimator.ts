import type { GenerationCount } from './GenerateNotebookSpeech';

/** The time left is shown after this many generated segments… */
export const ESTIMATE_AFTER_SEGMENTS = 2;
/** …or after this many seconds with at least one (ADR-0021 §11). */
export const ESTIMATE_AFTER_SECONDS = 20;
/** Segments of the moving average of seconds per character. */
export const AVERAGE_WINDOW = 5;

export interface ProgressSnapshot {
  /** Whole percent of the prepared characters, counting what was already there. */
  readonly percent: number;
  /** Seconds left, or null while it is still being calculated. */
  readonly secondsLeft: number | null;
}

/**
 * Progress of a generation by prepared characters, and the time left from the seconds per
 * character measured in this run: a moving average of the last segments, since the first ones can
 * be slower while the engine warms up.
 */
export class ProgressEstimator {
  private readonly now: () => number;
  private doneCharacters: number;
  private readonly totalCharacters: number;
  private readonly recent: { seconds: number; characters: number }[] = [];
  private firstStart: number | null = null;
  private segmentStart: number | null = null;
  private generated = 0;

  constructor(count: GenerationCount, now: () => number = () => performance.now()) {
    this.doneCharacters = count.doneCharacters;
    this.totalCharacters = count.totalCharacters;
    this.now = now;
  }

  segmentStarted(): void {
    this.segmentStart = this.now();
    this.firstStart ??= this.segmentStart;
  }

  segmentDone(characters: number): void {
    if (this.segmentStart !== null) {
      this.recent.push({ seconds: (this.now() - this.segmentStart) / 1000, characters });
      if (this.recent.length > AVERAGE_WINDOW) this.recent.shift();
      this.generated++;
    }
    this.segmentStart = null;
    this.doneCharacters += characters;
  }

  snapshot(): ProgressSnapshot {
    const percent =
      this.totalCharacters === 0
        ? 100
        : Math.min(100, Math.floor((this.doneCharacters / this.totalCharacters) * 100));
    return { percent, secondsLeft: this.secondsLeft() };
  }

  private secondsLeft(): number | null {
    const elapsed = this.firstStart === null ? 0 : (this.now() - this.firstStart) / 1000;
    const enough =
      this.generated >= ESTIMATE_AFTER_SEGMENTS ||
      (this.generated >= 1 && elapsed >= ESTIMATE_AFTER_SECONDS);
    if (!enough) return null;
    const seconds = this.recent.reduce((total, sample) => total + sample.seconds, 0);
    const characters = this.recent.reduce((total, sample) => total + sample.characters, 0);
    const left = this.totalCharacters - this.doneCharacters;
    return characters === 0 ? 0 : (left * seconds) / characters;
  }
}
