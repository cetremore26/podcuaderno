import { createFile, MP4BoxBuffer, type Movie } from 'mp4box';

/** Reads an MP4 with mp4box (BSD-3-Clause) and returns its movie info; used by the tests. */
export function probeMp4(bytes: Uint8Array): Movie {
  const file = createFile();
  let info: Movie | null = null;
  let failure: unknown = null;
  file.onReady = (movie) => (info = movie);
  file.onError = (module, message) => (failure = new Error(`${module}: ${message}`));
  const buffer = MP4BoxBuffer.fromArrayBuffer(bytes.slice().buffer, 0);
  file.appendBuffer(buffer);
  file.flush();
  if (failure) throw failure;
  if (!info) throw new Error('mp4box could not read the file');
  return info;
}
