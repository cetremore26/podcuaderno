import { describe, expect, it } from 'vitest';
import {
  box,
  childBoxes,
  children,
  concatBytes,
  dumpTree,
  find,
  fullBox,
  readBoxHeader,
  rebuildContainer,
  slice,
  u32,
  u64,
  ascii,
} from './mp4Boxes';

describe('mp4Boxes', () => {
  it('writes a box with its 32-bit size and type', () => {
    const bytes = box('free', Uint8Array.of(1, 2, 3));
    expect(Array.from(bytes)).toEqual([0, 0, 0, 11, 0x66, 0x72, 0x65, 0x65, 1, 2, 3]);
    expect(readBoxHeader(bytes, 0)).toEqual({ type: 'free', start: 0, size: 11, headerSize: 8 });
  });

  it('writes the version and flags of a full box', () => {
    const bytes = fullBox('tkhd', 1, 0x000003);
    expect(Array.from(bytes.subarray(8))).toEqual([1, 0, 0, 3]);
  });

  it('reads a 64-bit size and a size of 0 (to the end)', () => {
    const large = concatBytes([u32(1), ascii('mdat'), u64(20), new Uint8Array(4)]);
    expect(readBoxHeader(large, 0)).toMatchObject({ type: 'mdat', size: 20, headerSize: 16 });
    const open = concatBytes([u32(0), ascii('mdat'), new Uint8Array(12)]);
    expect(readBoxHeader(open, 0)).toMatchObject({ type: 'mdat', size: 20, headerSize: 8 });
  });

  it('rejects a size smaller than its header', () => {
    const bad = concatBytes([u32(4), ascii('free')]);
    expect(() => readBoxHeader(bad, 0)).toThrow(/Invalid size/);
  });

  it('finds nested boxes, skipping the version and flags of meta', () => {
    const ilst = box('ilst', box('©nam', box('data', u32(1), u32(0), ascii('x'))));
    const moov = box('moov', box('udta', fullBox('meta', 0, 0, ilst)));
    const root = childBoxes(moov, 0, moov.length)[0];
    const found = find(moov, root, 'udta', 'meta', 'ilst');
    expect(found?.type).toBe('ilst');
    expect(Array.from(slice(moov, found!))).toEqual(Array.from(ilst));
    expect(dumpTree(moov, [root])).toEqual([
      `moov ${moov.length}`,
      `  udta ${moov.length - 8}`,
      `    meta ${moov.length - 16}`,
      `      ilst ${ilst.length}`,
      `        ©nam ${ilst.length - 8}`,
    ]);
  });

  it('rebuilds a meta box keeping its version and flags', () => {
    const meta = fullBox('meta', 0, 0, box('hdlr'), box('ilst'));
    const ref = readBoxHeader(meta, 0);
    const rebuilt = rebuildContainer(meta, ref, [box('ilst', box('stik'))]);
    const again = readBoxHeader(rebuilt, 0);
    expect(children(rebuilt, again).map((child) => child.type)).toEqual(['ilst']);
    expect(Array.from(rebuilt.subarray(8, 12))).toEqual([0, 0, 0, 0]);
  });
});
