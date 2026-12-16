import { describe, expect, it } from 'vitest';
import { buildFake } from './fakeAudiobook';
import {
  addChapters,
  chplBox,
  MAX_NERO_CHAPTERS,
  memoryFile,
  textSample,
  truncateUtf8,
  variantFileName,
  type Chapter,
  type ChapterVariant,
} from './m4bChapters';
import { childBoxes, children, find, fourcc, slice, type BoxRef } from './mp4Boxes';
import { probeMp4 } from './mp4Probe';

function moovOf(bytes: Uint8Array): { moov: BoxRef; top: BoxRef[] } {
  const top = childBoxes(bytes, 0, bytes.length);
  const moov = top.find((box) => box.type === 'moov');
  if (!moov) throw new Error('no moov');
  return { moov, top };
}

function u32At(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset);
}

function tracks(bytes: Uint8Array, moov: BoxRef): BoxRef[] {
  return children(bytes, moov).filter((box) => box.type === 'trak');
}

function handlerOf(bytes: Uint8Array, trak: BoxRef): string {
  const hdlr = find(bytes, trak, 'mdia', 'hdlr')!;
  return fourcc(bytes, hdlr.start + 16);
}

function trackIdOf(bytes: Uint8Array, trak: BoxRef): number {
  const tkhd = find(bytes, trak, 'tkhd')!;
  return u32At(bytes, tkhd.start + 20);
}

/** Reads a Nero `chpl`: start times in 100 ns units and UTF-8 titles. */
function readChpl(bytes: Uint8Array, chpl: BoxRef): { start: bigint; title: string }[] {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = chpl.start + 12 + 4;
  const count = bytes[offset];
  offset += 1;
  const out: { start: bigint; title: string }[] = [];
  for (let index = 0; index < count; index++) {
    const start = data.getBigUint64(offset);
    const length = bytes[offset + 8];
    const title = new TextDecoder().decode(bytes.subarray(offset + 9, offset + 9 + length));
    out.push({ start, title });
    offset += 9 + length;
  }
  return out;
}

/** The titles stored in the chapter track's samples, read through its `stco` and `stsz`. */
function readTextSamples(bytes: Uint8Array, trak: BoxRef): string[] {
  const stbl = find(bytes, trak, 'mdia', 'minf', 'stbl')!;
  const stsz = find(bytes, stbl, 'stsz')!;
  const stco = find(bytes, stbl, 'stco')!;
  const count = u32At(bytes, stsz.start + 16);
  let offset = u32At(bytes, stco.start + 16);
  const titles: string[] = [];
  for (let index = 0; index < count; index++) {
    const size = u32At(bytes, stsz.start + 20 + index * 4);
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    titles.push(new TextDecoder().decode(bytes.subarray(offset + 2, offset + 2 + length)));
    expect(fourcc(bytes, offset + 2 + length + 4)).toBe('encd');
    offset += size;
  }
  return titles;
}

/** `stts` of the chapter track, expanded to the start of each sample in media units. */
function sampleStarts(bytes: Uint8Array, trak: BoxRef): number[] {
  const stts = find(bytes, trak, 'mdia', 'minf', 'stbl', 'stts')!;
  const entries = u32At(bytes, stts.start + 12);
  const starts: number[] = [];
  let time = 0;
  for (let index = 0; index < entries; index++) {
    const count = u32At(bytes, stts.start + 16 + index * 8);
    const delta = u32At(bytes, stts.start + 20 + index * 8);
    for (let sample = 0; sample < count; sample++) {
      starts.push(time);
      time += delta;
    }
  }
  return starts;
}

async function withChapters(
  seconds: number[],
  variant: ChapterVariant,
  titles?: (index: number) => string,
) {
  const fake = await buildFake(seconds);
  const chapters: Chapter[] = fake.chapters.map((chapter, index) => ({
    title: titles ? titles(index) : chapter.title,
    start: chapter.start,
  }));
  const file = memoryFile(fake.bytes);
  const report = await addChapters(file, chapters, { variant });
  return { before: fake.bytes, after: file.bytes(), chapters, report };
}

describe('textSample', () => {
  it('stores the UTF-8 length in bytes, the title and the encd box', () => {
    const sample = textSample('Fórmulas 🧪');
    const length = new TextEncoder().encode('Fórmulas 🧪').length;
    expect(length).toBe(14);
    expect((sample[0] << 8) | sample[1]).toBe(length);
    expect(sample.length).toBe(2 + length + 12);
    expect(fourcc(sample, 2 + length + 4)).toBe('encd');
  });

  it('cuts long titles without splitting a character', () => {
    const cut = truncateUtf8('aé', 2);
    expect(new TextDecoder().decode(cut)).toBe('a');
  });
});

describe('variantFileName', () => {
  it('names one file per chapter variant', () => {
    expect(variantFileName('voz10-ald', 'quicktime+nero')).toBe('voz10-ald-qt-nero.m4a');
    expect(variantFileName('voz10-ald', 'quicktime')).toBe('voz10-ald-qt.m4a');
    expect(variantFileName('voz10-ald', 'nero')).toBe('voz10-ald-nero.m4a');
  });
});

describe('chplBox', () => {
  it('writes start times in 100 ns units', () => {
    const bytes = chplBox([
      { title: 'Uno', start: 0 },
      { title: 'Dos', start: 12.5 },
    ]);
    const ref = childBoxes(bytes, 0, bytes.length)[0];
    expect(bytes[8]).toBe(1); // version
    expect(readChpl(bytes, ref)).toEqual([
      { start: 0n, title: 'Uno' },
      { start: 125_000_000n, title: 'Dos' },
    ]);
  });
});

describe('addChapters', () => {
  it('adds a QuickTime text track and Nero chapters without touching the audio', async () => {
    const { before, after, chapters, report } = await withChapters([4, 6, 5], 'quicktime+nero');
    const old = moovOf(before);
    const next = moovOf(after);

    // Everything before the old moov (ftyp and the audio mdat) is unchanged.
    expect(Array.from(after.subarray(0, old.moov.start))).toEqual(
      Array.from(before.subarray(0, old.moov.start)),
    );
    expect(report.bytesAfter).toBe(after.length);
    expect(next.top.map((box) => box.type)).toEqual(['ftyp', 'mdat', 'mdat', 'moov']);

    const [audio, text] = tracks(after, next.moov);
    const [oldAudio] = tracks(before, old.moov);
    expect(handlerOf(after, audio)).toBe('soun');
    expect(handlerOf(after, text)).toBe('text');

    // tref/chap points to the text track, which mvhd's next_track_ID now skips.
    const chap = find(after, audio, 'tref', 'chap')!;
    const textId = trackIdOf(after, text);
    expect(u32At(after, chap.start + 8)).toBe(textId);
    expect(textId).toBe(trackIdOf(after, audio) + 1);
    const mvhd = find(after, next.moov, 'mvhd')!;
    expect(u32At(after, mvhd.start + 12 + 92)).toBe(textId + 1); // version 0

    // The audio sample table (offsets included) is byte for byte the same.
    const stbl = (bytes: Uint8Array, trak: BoxRef) =>
      Array.from(slice(bytes, find(bytes, trak, 'mdia', 'minf', 'stbl')!));
    expect(stbl(after, audio)).toEqual(stbl(before, oldAudio));

    // Same durations for mp4box.
    const movieBefore = probeMp4(before);
    const movieAfter = probeMp4(after);
    expect(movieAfter.duration / movieAfter.timescale).toBeCloseTo(
      movieBefore.duration / movieBefore.timescale,
      6,
    );
    const audioAfter = movieAfter.tracks.find((track) => track.id === trackIdOf(after, audio))!;
    expect(audioAfter.nb_samples).toBe(movieBefore.audioTracks[0].nb_samples);
    expect(audioAfter.duration).toBe(movieBefore.audioTracks[0].duration);
    const textTrack = movieAfter.tracks.find((track) => track.id === textId)!;
    expect(textTrack.nb_samples).toBe(chapters.length);

    // The samples hold the titles and start where the chapters start.
    expect(readTextSamples(after, text)).toEqual(chapters.map((chapter) => chapter.title));
    const timescale = u32At(after, find(after, text, 'mdia', 'mdhd')!.start + 20);
    const starts = sampleStarts(after, text).map((start) => start / timescale);
    chapters.forEach((chapter, index) => expect(starts[index]).toBeCloseTo(chapter.start, 4));

    // Nero chapters, in 100 ns units.
    const chpl = find(after, next.moov, 'udta', 'chpl')!;
    expect(readChpl(after, chpl)).toEqual(
      chapters.map((chapter) => ({
        start: BigInt(Math.round(chapter.start * 10_000_000)),
        title: chapter.title,
      })),
    );
  });

  it('writes only the QuickTime track or only chpl when asked', async () => {
    const quicktime = await withChapters([3, 3], 'quicktime');
    const qtMoov = moovOf(quicktime.after).moov;
    expect(tracks(quicktime.after, qtMoov)).toHaveLength(2);
    expect(find(quicktime.after, qtMoov, 'udta', 'chpl')).toBeUndefined();

    const nero = await withChapters([3, 3], 'nero');
    const neroMoov = moovOf(nero.after);
    expect(tracks(nero.after, neroMoov.moov)).toHaveLength(1);
    expect(find(nero.after, tracks(nero.after, neroMoov.moov)[0], 'tref')).toBeUndefined();
    expect(readChpl(nero.after, find(nero.after, neroMoov.moov, 'udta', 'chpl')!)).toHaveLength(2);
    // No chapter mdat: the new moov goes exactly where the old one was.
    expect(neroMoov.moov.start).toBe(moovOf(nero.before).moov.start);
  });

  it('handles a single chapter', async () => {
    const { after } = await withChapters([5], 'quicktime+nero');
    const { moov } = moovOf(after);
    expect(readTextSamples(after, tracks(after, moov)[1])).toEqual(['Capítulo 1']);
    expect(readChpl(after, find(after, moov, 'udta', 'chpl')!)).toEqual([
      { start: 0n, title: 'Capítulo 1' },
    ]);
  });

  it('keeps 255 chapters in chpl and all of them in the QuickTime track', async () => {
    const seconds = Array.from({ length: MAX_NERO_CHAPTERS + 1 }, () => 0.1);
    const { after } = await withChapters(seconds, 'quicktime+nero');
    const { moov } = moovOf(after);
    expect(readTextSamples(after, tracks(after, moov)[1])).toHaveLength(256);
    const nero = readChpl(after, find(after, moov, 'udta', 'chpl')!);
    expect(nero).toHaveLength(MAX_NERO_CHAPTERS);
    expect(nero.at(-1)?.title).toBe('Capítulo 255');
  });

  it('keeps accented and emoji titles in UTF-8', async () => {
    const titles = ['1. Introducción', '1.1 Ñandú: ¿qué es?', '1.2 Fórmulas 🧪'];
    const { after } = await withChapters([2, 2, 2], 'quicktime+nero', (index) => titles[index]);
    const { moov } = moovOf(after);
    expect(readTextSamples(after, tracks(after, moov)[1])).toEqual(titles);
    expect(readChpl(after, find(after, moov, 'udta', 'chpl')!).map((c) => c.title)).toEqual(titles);
  });

  it('refuses a file whose moov is not at the end', async () => {
    const { bytes } = await buildFake([1]);
    const padded = new Uint8Array(bytes.length + 8);
    padded.set(bytes);
    padded.set([0, 0, 0, 8, 0x66, 0x72, 0x65, 0x65], bytes.length);
    await expect(
      addChapters(memoryFile(padded), [{ title: 'x', start: 0 }], { variant: 'nero' }),
    ).rejects.toThrow(/moov/);
  });
});
