import type { PreparedText, SpeechSegment } from './types';

/** Name of a generated segment: the SHA-256 of what it sounds like, in hexadecimal (ADR-0021). */
export type SegmentKey = string;

/** Digest of a text in hexadecimal; injected so the key can be tested without `crypto.subtle`. */
export type Digest = (text: string) => Promise<string>;

/** The voice that reads a segment; any change makes a different segment. */
export interface VoiceSettings {
  readonly voice: string;
  /** Revision of the model files (a commit, never `main`). */
  readonly modelRevision: string;
  /** Speed the user chose: 1 is the normal speed. */
  readonly speed: number;
}

/** Version of what the key covers; raising it regenerates every segment. */
export const SEGMENT_KEY_FORMAT = 1;

/**
 * The key of a segment: the digest of the format, the voice, the model revision, the speed and the
 * texts as the engine prepares them. Ids and positions are left out, so moving a concept or a topic
 * keeps its audio; a change that leaves the prepared text equal keeps it too.
 */
export function segmentKey(
  segment: SpeechSegment,
  settings: VoiceSettings,
  prepare: (text: string) => PreparedText,
  digest: Digest,
): Promise<SegmentKey> {
  const parts = segment.parts.map((part) =>
    part.kind === 'text' ? { text: prepare(part.text) } : { silence: part.seconds },
  );
  return digest(
    JSON.stringify({
      format: SEGMENT_KEY_FORMAT,
      voice: settings.voice,
      modelRevision: settings.modelRevision,
      speed: settings.speed,
      parts,
    }),
  );
}

/** SHA-256 of a text in lowercase hexadecimal, with the Web Crypto API of the browser. */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
  );
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
