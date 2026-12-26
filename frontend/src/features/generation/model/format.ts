const MEBIBYTE = 2 ** 20;

/** «92 MB», «menos de 1 MB». */
export function formatMegabytes(bytes: number): string {
  const megabytes = Math.round(bytes / MEBIBYTE);
  return megabytes < 1 ? 'menos de 1 MB' : `${megabytes.toLocaleString('es')} MB`;
}

/** «25 min», «menos de un minuto». */
export function formatMinutes(seconds: number): string {
  return seconds < 60 ? 'menos de un minuto' : `${Math.round(seconds / 60)} min`;
}

/** B36: «Faltan unos 3 minutos.», «Falta menos de un minuto.». */
export function formatTimeLeft(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (seconds < 60 || minutes < 1) return 'Falta menos de un minuto.';
  return minutes === 1 ? 'Falta cerca de un minuto.' : `Faltan unos ${minutes} minutos.`;
}

/** «0,20 s por segundo de audio»: how fast this device generates (ADR-0021 §11). */
export function formatRealTimeFactor(factor: number): string {
  return `${factor.toFixed(2).replace('.', ',')} s por segundo de audio`;
}

/** «1 concepto», «12 conceptos». */
export function conceptCount(count: number): string {
  return count === 1 ? '1 concepto' : `${count} conceptos`;
}

/** «1 tema», «3 temas». */
export function topicCount(count: number): string {
  return count === 1 ? '1 tema' : `${count} temas`;
}

/** The voice reads about 20 000 characters in 30 minutes (ADR-0021 §8). */
export const SECONDS_PER_CHARACTER = (30 * 60) / 20_000;

/** Seconds of audio of a WAV segment of 16-bit mono samples at 22 050 Hz. */
export function audioSecondsOf(bytes: number): number {
  return bytes / (22_050 * 2);
}
