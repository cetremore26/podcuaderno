/** Totals of one voice run over the corpus (plan §5.2). */
export interface VoiceTotals {
  /** Seconds of work: phonemizing and inferring every title and concept, without the start-up. */
  readonly workSeconds: number;
  readonly audioSamples: number;
  readonly sampleRate: number;
  readonly characters: number;
}

export interface VoiceMetrics {
  readonly synthesisSeconds: number;
  readonly audioMinutes: number;
  readonly rtf: number;
  readonly charactersPerSecond: number;
  /** The number compared with the 10 minutes of R-01. */
  readonly minutesFor20000: number;
}

export function voiceMetrics(totals: VoiceTotals): VoiceMetrics {
  const audioSeconds = totals.audioSamples / totals.sampleRate;
  const charactersPerSecond = totals.characters / totals.workSeconds;
  return {
    synthesisSeconds: totals.workSeconds,
    audioMinutes: audioSeconds / 60,
    rtf: totals.workSeconds / audioSeconds,
    charactersPerSecond,
    minutesFor20000: 20_000 / charactersPerSecond / 60,
  };
}

/** Seconds left, by the rate so far; null until there is something to go by. */
export function estimateRemaining(
  done: number,
  total: number,
  elapsedSeconds: number,
): number | null {
  if (done <= 0 || elapsedSeconds <= 0) return null;
  return Math.max(0, ((total - done) * elapsedSeconds) / done);
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  return minutes > 0 ? `${minutes} min ${whole % 60} s` : `${whole} s`;
}
