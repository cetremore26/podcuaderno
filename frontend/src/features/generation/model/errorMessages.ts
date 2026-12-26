import type { GenerationFailure } from '@/core/audio/worker/protocol';

/** B37: what the page says when a generation stops with an error. */
export function failureMessage(failure: GenerationFailure): string {
  switch (failure.code) {
    case 'download':
      return 'No pudimos descargar la voz. Revisa tu conexión e inténtalo de nuevo.';
    case 'damaged':
      return 'La voz descargada llegó dañada. La borramos; inténtalo de nuevo.';
    case 'storage-full':
      return 'Este dispositivo se quedó sin espacio. Libera espacio y sigue: lo ya generado se conserva.';
    case 'segment':
      return `No pudimos generar «${failure.segmentTitle ?? ''}». Inténtalo de nuevo; si se repite, revisa su texto o escribe un texto para audio.`;
    default:
      return 'No pudimos generar el audio. Inténtalo de nuevo.';
  }
}

export const UNSUPPORTED_MESSAGE =
  'Este navegador no puede generar la voz. Usa Safari, Chrome, Edge o Firefox actualizados.';

export const BUSY_ELSEWHERE_MESSAGE =
  'Ya se está generando audio en otra pestaña. Espera a que termine o ciérrala.';

export function stuckMessage(title: string | null): string {
  const where = title ? ` en «${title}»` : '';
  return `La generación se detuvo dos veces${where}. Puede que a este dispositivo le falte memoria. Inténtalo de nuevo o usa un computador.`;
}
