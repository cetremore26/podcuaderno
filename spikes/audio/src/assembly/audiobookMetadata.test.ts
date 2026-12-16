import { describe, expect, it } from 'vitest';
import { audiobookTags, SPIKE_ARTIST, wrapLines } from './audiobookMetadata';
import { buildFake } from './fakeAudiobook';
import { addChapters, memoryFile } from './m4bChapters';
import { childBoxes, children, find, fourcc, type BoxRef } from './mp4Boxes';

/** A tiny stand-in for the PNG cover (the real one is drawn with OffscreenCanvas in the browser). */
const FAKE_PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4);

function ilstOf(bytes: Uint8Array): BoxRef {
  const moov = childBoxes(bytes, 0, bytes.length).find((box) => box.type === 'moov')!;
  const ilst = find(bytes, moov, 'udta', 'meta', 'ilst');
  if (!ilst) throw new Error('no ilst');
  return ilst;
}

/** The payload of an iTunes item's `data` box (after its type and locale words). */
function itemData(bytes: Uint8Array, ilst: BoxRef, type: string): Uint8Array | undefined {
  const item = children(bytes, ilst).find((box) => box.type === type);
  if (!item) return undefined;
  const data = children(bytes, item).find((box) => box.type === 'data')!;
  return bytes.subarray(data.start + 16, data.start + data.size);
}

const text = (bytes: Uint8Array | undefined) => (bytes ? new TextDecoder().decode(bytes) : null);

describe('audiobookTags', () => {
  it('names the spike as the author and the notebook as title and album', () => {
    const tags = audiobookTags('Historia de Colombia', FAKE_PNG);
    expect(tags).toMatchObject({
      title: 'Historia de Colombia',
      artist: SPIKE_ARTIST,
      album: 'Historia de Colombia',
      genre: 'Audiobook',
    });
    expect(tags.images?.[0]).toMatchObject({ mimeType: 'image/png', kind: 'coverFront' });
    expect(audiobookTags('x').images).toBeUndefined();
  });

  it('wraps a long title by width', () => {
    const lines = wrapLines((value) => value.length, 'Cuaderno de prueba del spike', 12);
    expect(lines).toEqual(['Cuaderno de', 'prueba del', 'spike']);
  });
});

describe('metadata in the file', () => {
  it('writes the tags and the cover, and stik = 2 after the chapters', async () => {
    const { bytes, chapters } = await buildFake(
      [2, 2],
      audiobookTags('Cuaderno ñandú 🧪', FAKE_PNG),
    );
    let ilst = ilstOf(bytes);
    expect(text(itemData(bytes, ilst, '©nam'))).toBe('Cuaderno ñandú 🧪');
    expect(text(itemData(bytes, ilst, '©ART'))).toBe(SPIKE_ARTIST);
    expect(text(itemData(bytes, ilst, '©alb'))).toBe('Cuaderno ñandú 🧪');
    expect(Array.from(itemData(bytes, ilst, 'covr') ?? [])).toEqual(Array.from(FAKE_PNG));

    const file = memoryFile(bytes);
    await addChapters(file, chapters, { variant: 'quicktime+nero', audiobook: true });
    const after = file.bytes();
    ilst = ilstOf(after);
    const types = children(after, ilst).map((box) => box.type);
    expect(types).toContain('©nam');
    expect(types).toContain('covr');
    const stik = children(after, ilst).find((box) => box.type === 'stik')!;
    const data = children(after, stik)[0];
    expect(fourcc(after, data.start + 4)).toBe('data');
    expect(after[data.start + 11]).toBe(21); // integer
    expect(after[data.start + 16]).toBe(2); // audiobook
    expect(Array.from(itemData(after, ilst, 'covr') ?? [])).toEqual(Array.from(FAKE_PNG));
  });
});
