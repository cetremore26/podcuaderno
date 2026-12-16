import type { MetadataTags } from 'mediabunny';

/** The author shown by the players: the spike is not the real application. */
export const SPIKE_ARTIST = 'Podcuaderno (spike)';
export const COVER_SIZE = 600;

/** iTunes-style tags of the audiobook (plan §4.2, branch 5): title, author, album and genre. */
export function audiobookTags(title: string, cover?: Uint8Array): MetadataTags {
  return {
    title,
    artist: SPIKE_ARTIST,
    albumArtist: SPIKE_ARTIST,
    album: title,
    genre: 'Audiobook',
    comment: 'Generado en el navegador (spike de HU-15).',
    images: cover ? [{ data: cover, mimeType: 'image/png', kind: 'coverFront' }] : undefined,
  };
}

/** Splits a title into lines that fit `maxWidth` with the current font. */
export function wrapLines(
  measure: (text: string) => number,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a 600 × 600 PNG cover with the notebook title (OffscreenCanvas, works in a worker). */
export async function drawCover(title: string): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(COVER_SIZE, COVER_SIZE);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('OffscreenCanvas 2D no disponible');
  context.fillStyle = '#1f3a5f';
  context.fillRect(0, 0, COVER_SIZE, COVER_SIZE);
  context.fillStyle = '#f2b134';
  context.fillRect(0, COVER_SIZE - 90, COVER_SIZE, 90);
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = 'bold 52px system-ui, sans-serif';
  const lines = wrapLines((text) => context.measureText(text).width, title, COVER_SIZE - 80).slice(
    0,
    5,
  );
  const top = (COVER_SIZE - 90) / 2 - ((lines.length - 1) * 64) / 2;
  lines.forEach((line, index) => context.fillText(line, COVER_SIZE / 2, top + index * 64));
  context.fillStyle = '#1f3a5f';
  context.font = '32px system-ui, sans-serif';
  context.fillText(SPIKE_ARTIST, COVER_SIZE / 2, COVER_SIZE - 45);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}
