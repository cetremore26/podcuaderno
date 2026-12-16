/** Minimal ISO BMFF (MP4) box reading and writing, enough to add chapters to a finished file. */

export interface BoxRef {
  readonly type: string;
  /** Offset of the box header in the buffer it was parsed from. */
  readonly start: number;
  readonly size: number;
  readonly headerSize: number;
}

/** Boxes whose payload is a list of boxes (`meta` too, after its 4 bytes of version and flags). */
const CONTAINERS = new Set([
  'moov',
  'trak',
  'mdia',
  'minf',
  'stbl',
  'udta',
  'edts',
  'dinf',
  'tref',
  'meta',
  'ilst',
]);

export function fourcc(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  );
}

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Reads the header at `offset`: 32-bit size, or 64-bit when the size is 1, or "to the end" when 0. */
export function readBoxHeader(bytes: Uint8Array, offset: number, end = bytes.length): BoxRef {
  if (offset + 8 > end) throw new Error(`Box header past the end at ${offset}`);
  const data = view(bytes);
  let size = data.getUint32(offset);
  const type = fourcc(bytes, offset + 4);
  let headerSize = 8;
  if (size === 1) {
    size = Number(data.getBigUint64(offset + 8));
    headerSize = 16;
  } else if (size === 0) {
    size = end - offset;
  }
  if (size < headerSize) throw new Error(`Invalid size ${size} for ${type} at ${offset}`);
  return { type, start: offset, size, headerSize };
}

/** The boxes laid one after the other between `start` and `end`. */
export function childBoxes(bytes: Uint8Array, start: number, end: number): BoxRef[] {
  const boxes: BoxRef[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    const box = readBoxHeader(bytes, offset, end);
    boxes.push(box);
    offset += box.size;
  }
  return boxes;
}

/** Where the children of a container box start (after `meta`'s version and flags). */
export function payloadStart(box: BoxRef): number {
  return box.start + box.headerSize + (box.type === 'meta' ? 4 : 0);
}

export function children(bytes: Uint8Array, box: BoxRef): BoxRef[] {
  return childBoxes(bytes, payloadStart(box), box.start + box.size);
}

/** The first box at the end of a path, e.g. `find(bytes, moov, 'trak', 'mdia', 'hdlr')`. */
export function find(bytes: Uint8Array, from: BoxRef, ...path: string[]): BoxRef | undefined {
  let current: BoxRef | undefined = from;
  for (const type of path) {
    if (!current || !CONTAINERS.has(current.type)) return undefined;
    current = children(bytes, current).find((box) => box.type === type);
  }
  return current;
}

export function slice(bytes: Uint8Array, box: BoxRef): Uint8Array {
  return bytes.subarray(box.start, box.start + box.size);
}

/** A printable tree, for debugging and for comparing with a reference file. */
export function dumpTree(bytes: Uint8Array, boxes: BoxRef[], depth = 0): string[] {
  const lines: string[] = [];
  for (const box of boxes) {
    lines.push(`${'  '.repeat(depth)}${box.type} ${box.size}`);
    if (CONTAINERS.has(box.type)) lines.push(...dumpTree(bytes, children(bytes, box), depth + 1));
  }
  return lines;
}

// ---- Writing ----

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export const u8 = (value: number) => Uint8Array.of(value & 0xff);
export const u16 = (value: number) => Uint8Array.of((value >>> 8) & 0xff, value & 0xff);
export function u32(value: number): Uint8Array {
  const out = new Uint8Array(4);
  view(out).setUint32(0, value >>> 0);
  return out;
}
export function u64(value: number | bigint): Uint8Array {
  const out = new Uint8Array(8);
  view(out).setBigUint64(0, BigInt(value));
  return out;
}
export function ascii(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}
export const utf8 = (text: string) => new TextEncoder().encode(text);

/** A box with a 32-bit size. */
export function box(type: string, ...payload: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const body = concatBytes(payload);
  return concatBytes([u32(body.length + 8), ascii(type), body]);
}

/** A full box: one byte of version and three of flags before the payload. */
export function fullBox(type: string, version: number, flags: number, ...payload: Uint8Array[]) {
  return box(type, u8(version), u8(flags >> 16), u16(flags & 0xffff), ...payload);
}

/** Rebuilds a container with the given children (raw bytes), keeping `meta`'s version and flags. */
export function rebuildContainer(bytes: Uint8Array, container: BoxRef, newChildren: Uint8Array[]) {
  const extra =
    container.type === 'meta'
      ? [bytes.subarray(container.start + container.headerSize, payloadStart(container))]
      : [];
  return box(container.type, ...extra, ...newChildren);
}
