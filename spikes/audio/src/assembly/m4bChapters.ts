import {
  ascii,
  box,
  childBoxes,
  children,
  concatBytes,
  find,
  fullBox,
  readBoxHeader,
  rebuildContainer,
  slice,
  u16,
  u32,
  u64,
  u8,
  utf8,
  type BoxRef,
} from './mp4Boxes';

/** A file that can be read and written at any offset (OPFS in the browser, memory in the tests). */
export interface RandomAccessFile {
  size(): Promise<number>;
  read(offset: number, length: number): Promise<Uint8Array>;
  /** Writes `data` at `offset` and cuts the file right after it. */
  writeTail(offset: number, data: Uint8Array): Promise<void>;
}

export interface Chapter {
  readonly title: string;
  /** Start on the file's timeline, in seconds. The first chapter starts at 0. */
  readonly start: number;
}

/** Which chapter lists to write: Apple reads the QuickTime track and ignores `chpl` (plan §1.1). */
export type ChapterVariant = 'quicktime+nero' | 'quicktime' | 'nero';

export interface ChapterOptions {
  readonly variant: ChapterVariant;
  /** Adds `stik` = 2 (audiobook) to the iTunes metadata when there is an `ilst`. */
  readonly audiobook?: boolean;
}

/** File name of one chapter variant: `quicktime+nero` → `qt-nero`. */
export function variantFileName(base: string, variant: ChapterVariant): string {
  return `${base}-${variant.replace('quicktime', 'qt').replace('+', '-')}.m4a`;
}

/** `chpl` holds at most 255 chapters, each title at most 255 bytes. */
export const MAX_NERO_CHAPTERS = 255;
const MAX_NERO_TITLE_BYTES = 255;

/** Marks a QuickTime text sample as UTF-8, as FFmpeg does. */
const ENCD = box('encd', u32(0x0000_0100));

/** The QuickTime text sample description FFmpeg writes for chapter tracks (`-f ipod`). */
const TEXT_SAMPLE_ENTRY = box(
  'text',
  new Uint8Array(6), // reserved
  u16(1), // data reference index
  u32(1), // display flags
  new Uint8Array([0, 0]), // justification
  new Uint8Array(4), // background colour
  new Uint8Array(8), // default text box
  new Uint8Array(4), // start and end char
  u16(1), // font id
  new Uint8Array([0, 0]), // face and size
  new Uint8Array(4), // foreground colour
  box('ftab', u16(1), u16(1), u8(0)),
);

const IDENTITY_MATRIX = concatBytes(
  [0x0001_0000, 0, 0, 0, 0x0001_0000, 0, 0, 0, 0x4000_0000].map((value) => u32(value)),
);

/** Cuts a UTF-8 title to `max` bytes without splitting a character. */
export function truncateUtf8(title: string, max: number): Uint8Array {
  const bytes = utf8(title);
  if (bytes.length <= max) return bytes;
  let end = max;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
  return bytes.subarray(0, end);
}

/** One text sample: 16-bit length, the UTF-8 title and the `encd` box. */
export function textSample(title: string): Uint8Array {
  const text = truncateUtf8(title, 0xffff);
  return concatBytes([u16(text.length), text, ENCD]);
}

/** Nero chapters: version 1, a reserved word, a count byte and (start in 100 ns, title) pairs. */
export function chplBox(chapters: readonly Chapter[]): Uint8Array {
  const kept = chapters.slice(0, MAX_NERO_CHAPTERS);
  return fullBox(
    'chpl',
    1,
    0,
    u32(0),
    u8(kept.length),
    ...kept.flatMap((chapter) => {
      const title = truncateUtf8(chapter.title, MAX_NERO_TITLE_BYTES);
      return [u64(BigInt(Math.round(chapter.start * 10_000_000))), u8(title.length), title];
    }),
  );
}

function readUint(bytes: Uint8Array, offset: number, size: 4 | 8): number {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return size === 4 ? data.getUint32(offset) : Number(data.getBigUint64(offset));
}

interface MovieHeader {
  readonly timescale: number;
  readonly nextTrackIdOffset: number;
  readonly nextTrackId: number;
}

function movieHeader(moov: Uint8Array, mvhd: BoxRef): MovieHeader {
  const version = moov[mvhd.start + 8];
  const body = mvhd.start + 12;
  const timescale = readUint(moov, body + (version === 1 ? 16 : 8), 4);
  const nextTrackIdOffset = body + (version === 1 ? 104 : 92);
  return { timescale, nextTrackIdOffset, nextTrackId: readUint(moov, nextTrackIdOffset, 4) };
}

/** Timescale and duration of a track's media (`mdhd`). */
function mediaTiming(moov: Uint8Array, mdhd: BoxRef): { timescale: number; duration: number } {
  const version = moov[mdhd.start + 8];
  const body = mdhd.start + 12;
  return version === 1
    ? { timescale: readUint(moov, body + 16, 4), duration: readUint(moov, body + 20, 8) }
    : { timescale: readUint(moov, body + 8, 4), duration: readUint(moov, body + 12, 4) };
}

function chapterTrack(params: {
  trackId: number;
  movieTimescale: number;
  mediaTimescale: number;
  mediaDuration: number;
  chapters: readonly Chapter[];
  sampleSizes: readonly number[];
  dataOffset: number;
}): Uint8Array {
  const { mediaTimescale, mediaDuration, chapters } = params;
  const starts = chapters.map((chapter) =>
    Math.min(mediaDuration, Math.round(chapter.start * mediaTimescale)),
  );
  starts[0] = 0;
  const durations = starts.map(
    (start, index) => (index + 1 < starts.length ? starts[index + 1] : mediaDuration) - start,
  );
  const movieDuration = Math.round((mediaDuration * params.movieTimescale) / mediaTimescale);
  const tkhd = fullBox(
    'tkhd',
    0,
    0x000002, // in movie, not enabled: a chapter track is not played
    u32(0),
    u32(0),
    u32(params.trackId),
    u32(0),
    u32(movieDuration),
    new Uint8Array(8),
    u16(0), // layer
    u16(0), // alternate group
    u16(0), // volume
    u16(0),
    IDENTITY_MATRIX,
    u32(0),
    u32(0),
  );
  const mdhd = fullBox(
    'mdhd',
    0,
    0,
    u32(0),
    u32(0),
    u32(mediaTimescale),
    u32(mediaDuration),
    u16(0x55c4),
    u16(0),
  );
  const hdlr = fullBox(
    'hdlr',
    0,
    0,
    u32(0),
    ascii('text'),
    new Uint8Array(12),
    utf8('SubtitleHandler'),
    u8(0),
  );
  const gmhd = box(
    'gmhd',
    fullBox('gmin', 0, 0, u16(0x40), u16(0x8000), u16(0x8000), u16(0x8000), u16(0), u16(0)),
    box('text', IDENTITY_MATRIX),
  );
  const dinf = box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1)));
  const stbl = box(
    'stbl',
    fullBox('stsd', 0, 0, u32(1), TEXT_SAMPLE_ENTRY),
    fullBox(
      'stts',
      0,
      0,
      u32(durations.length),
      ...durations.flatMap((duration) => [u32(1), u32(duration)]),
    ),
    fullBox('stsc', 0, 0, u32(1), u32(1), u32(chapters.length), u32(1)),
    fullBox(
      'stsz',
      0,
      0,
      u32(0),
      u32(params.sampleSizes.length),
      ...params.sampleSizes.map((size) => u32(size)),
    ),
    params.dataOffset > 0xffff_ffff
      ? fullBox('co64', 0, 0, u32(1), u64(params.dataOffset))
      : fullBox('stco', 0, 0, u32(1), u32(params.dataOffset)),
  );
  return box('trak', tkhd, box('mdia', mdhd, hdlr, box('minf', gmhd, dinf, stbl)));
}

/** `stik` = 2 (audiobook) for the iTunes metadata list. */
function stikAtom(): Uint8Array {
  return box('stik', box('data', u32(21), u32(0), u8(2)));
}

/** Adds `chpl` and `stik` to `udta` (creating it if needed). */
function patchUdta(
  moov: Uint8Array,
  udta: BoxRef | undefined,
  options: ChapterOptions,
  chapters: readonly Chapter[],
) {
  const extra: Uint8Array[] = [];
  const nero = options.variant !== 'quicktime';
  if (!udta) {
    if (nero) extra.push(chplBox(chapters));
    return extra.length ? box('udta', ...extra) : null;
  }
  const parts = children(moov, udta)
    .filter((child) => child.type !== 'chpl')
    .map((child) => {
      if (child.type !== 'meta' || !options.audiobook) return slice(moov, child);
      const ilst = find(moov, child, 'ilst');
      if (!ilst) return slice(moov, child);
      const items = children(moov, ilst)
        .filter((item) => item.type !== 'stik')
        .map((item) => slice(moov, item));
      const newIlst = rebuildContainer(moov, ilst, [...items, stikAtom()]);
      return rebuildContainer(
        moov,
        child,
        children(moov, child).map((part) => (part.type === 'ilst' ? newIlst : slice(moov, part))),
      );
    });
  if (nero) parts.push(chplBox(chapters));
  return rebuildContainer(moov, udta, parts);
}

export interface ChapterReport {
  readonly chapters: number;
  readonly bytesBefore: number;
  readonly bytesAfter: number;
}

/**
 * Adds chapters to a finished MP4 whose `moov` is the last box (mediabunny with `fastStart: false`).
 * The audio is not touched: a small `mdat` with the chapter titles goes where the `moov` was, and a
 * new `moov` follows it with (1) a QuickTime text track and `tref/chap` on the audio track, (2) a
 * Nero `chpl` in `udta`, or both. Audio offsets (`stco`) stay valid because nothing moves before them.
 */
export async function addChapters(
  file: RandomAccessFile,
  chapters: readonly Chapter[],
  options: ChapterOptions,
): Promise<ChapterReport> {
  if (chapters.length === 0) throw new Error('No hay capítulos');
  const size = await file.size();
  let offset = 0;
  let moovRef: BoxRef | null = null;
  while (offset + 8 <= size) {
    const header = await file.read(offset, Math.min(16, size - offset));
    const ref = readBoxHeader(header, 0, Math.max(header.length, 16));
    const real = {
      ...ref,
      start: offset,
      size: ref.type === 'mdat' && ref.size === 0 ? size - offset : ref.size,
    };
    if (real.type === 'moov') moovRef = real;
    offset += real.size;
  }
  if (!moovRef) throw new Error('El archivo no tiene moov');
  if (moovRef.start + moovRef.size !== size)
    throw new Error('El moov no está al final del archivo');

  const moov = await file.read(moovRef.start, moovRef.size);
  const root = childBoxes(moov, 0, moov.length)[0];
  const parts = children(moov, root);
  const mvhd = parts.find((part) => part.type === 'mvhd');
  const audio = parts.find(
    (part) =>
      part.type === 'trak' &&
      (() => {
        const hdlr = find(moov, part, 'mdia', 'hdlr');
        return hdlr
          ? String.fromCharCode(...moov.subarray(hdlr.start + 16, hdlr.start + 20)) === 'soun'
          : false;
      })(),
  );
  if (!mvhd || !audio) throw new Error('No se encontró la pista de audio');
  const header = movieHeader(moov, mvhd);
  const audioMdhd = find(moov, audio, 'mdia', 'mdhd');
  if (!audioMdhd) throw new Error('La pista de audio no tiene mdhd');
  const timing = mediaTiming(moov, audioMdhd);

  const quicktime = options.variant !== 'nero';
  const samples = quicktime ? chapters.map((chapter) => textSample(chapter.title)) : [];
  const chapterMdat = quicktime ? box('mdat', ...samples) : new Uint8Array(0);
  const trackId = header.nextTrackId;

  const newParts: Uint8Array[] = [];
  const lastTrak = parts.reduce((last, part, index) => (part.type === 'trak' ? index : last), -1);
  let udtaSeen = false;
  parts.forEach((part, index) => {
    if (part === mvhd) {
      const bytes = slice(moov, part).slice();
      if (quicktime)
        new DataView(bytes.buffer).setUint32(header.nextTrackIdOffset - part.start, trackId + 1);
      newParts.push(bytes);
    } else if (part === audio && quicktime) {
      const trakParts = children(moov, part).filter((child) => child.type !== 'tref');
      const rebuilt: Uint8Array[] = [];
      for (const child of trakParts) {
        rebuilt.push(slice(moov, child));
        if (child.type === 'tkhd') rebuilt.push(box('tref', box('chap', u32(trackId))));
      }
      newParts.push(box('trak', ...rebuilt));
    } else if (part.type === 'udta') {
      udtaSeen = true;
      const udta = patchUdta(moov, part, options, chapters);
      if (udta) newParts.push(udta);
    } else {
      newParts.push(slice(moov, part));
    }
    if (index === lastTrak && quicktime) {
      newParts.push(
        chapterTrack({
          trackId,
          movieTimescale: header.timescale,
          mediaTimescale: timing.timescale,
          mediaDuration: timing.duration,
          chapters,
          sampleSizes: samples.map((sample) => sample.length),
          dataOffset: moovRef!.start + 8,
        }),
      );
    }
  });
  if (!udtaSeen) {
    const udta = patchUdta(moov, undefined, options, chapters);
    if (udta) newParts.push(udta);
  }
  const tail = concatBytes([chapterMdat, box('moov', ...newParts)]);
  await file.writeTail(moovRef.start, tail);
  return { chapters: chapters.length, bytesBefore: size, bytesAfter: moovRef.start + tail.length };
}

/** A `RandomAccessFile` over a byte array, for tests and small files. */
export function memoryFile(initial: Uint8Array): RandomAccessFile & { bytes(): Uint8Array } {
  let data = initial;
  return {
    size: async () => data.length,
    read: async (offset, length) => data.slice(offset, offset + length),
    writeTail: async (offset, tail) => {
      const next = new Uint8Array(offset + tail.length);
      next.set(data.subarray(0, offset));
      next.set(tail, offset);
      data = next;
    },
    bytes: () => data,
  };
}

/** The part of `FileSystemSyncAccessHandle` (workers only, not in the DOM types) used here. */
interface SyncAccessHandle {
  read(buffer: Uint8Array, options: { at: number }): number;
  write(data: Uint8Array, options: { at: number }): number;
  truncate(size: number): void;
  getSize(): number;
  flush(): void;
  close(): void;
}

type SyncCapableHandle = FileSystemFileHandle & {
  createSyncAccessHandle?: () => Promise<SyncAccessHandle>;
};

/**
 * A `RandomAccessFile` over an OPFS file. In a worker it uses a sync access handle (positioned
 * writes, no copy of the file); elsewhere a writable that keeps the existing data.
 */
export async function opfsFile(
  handle: FileSystemFileHandle,
): Promise<RandomAccessFile & { close(): void }> {
  const syncCapable = handle as SyncCapableHandle;
  if (typeof syncCapable.createSyncAccessHandle === 'function') {
    const access = await syncCapable.createSyncAccessHandle();
    return {
      size: async () => access.getSize(),
      read: async (offset, length) => {
        const buffer = new Uint8Array(length);
        const read = access.read(buffer, { at: offset });
        return buffer.subarray(0, read);
      },
      writeTail: async (offset, tail) => {
        access.write(tail, { at: offset });
        access.truncate(offset + tail.length);
        access.flush();
      },
      close: () => access.close(),
    };
  }
  return {
    size: async () => (await handle.getFile()).size,
    read: async (offset, length) =>
      new Uint8Array(await (await handle.getFile()).slice(offset, offset + length).arrayBuffer()),
    writeTail: async (offset, tail) => {
      const writable = await handle.createWritable({ keepExistingData: true });
      await writable.write({
        type: 'write',
        position: offset,
        data: tail as Uint8Array<ArrayBuffer>,
      });
      await writable.truncate(offset + tail.length);
      await writable.close();
    },
    close: () => undefined,
  };
}
