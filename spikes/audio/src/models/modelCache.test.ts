import { describe, expect, it } from 'vitest';
import { readWithProgress, sha256Hex } from './modelCache';

function streamOf(...chunks: number[][]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new Uint8Array(chunk));
      controller.close();
    },
  });
}

describe('readWithProgress', () => {
  it('reads every chunk and reports the progress', async () => {
    const seen: number[] = [];
    const data = await readWithProgress(streamOf([1, 2], [3]), 3, (loaded) => seen.push(loaded));
    expect([...data]).toEqual([1, 2, 3]);
    expect(seen).toEqual([2, 3]);
  });

  it('copes with a body larger or smaller than announced', async () => {
    expect([...(await readWithProgress(streamOf([1, 2], [3, 4]), 2, () => {}))]).toEqual([
      1, 2, 3, 4,
    ]);
    expect([...(await readWithProgress(streamOf([9]), 4, () => {}))]).toEqual([9]);
  });
});

describe('sha256Hex', () => {
  it('hashes like sha256sum', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
