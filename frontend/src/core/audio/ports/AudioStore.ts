import type { SegmentKey } from '@/core/audio/script/segmentKey';

/** Whose audio and of which notebook: each user keeps apart the audio of each notebook. */
export interface AudioLocation {
  readonly subject: string;
  readonly notebookId: string;
}

/**
 * Writes one segment. Nothing counts until `commit`: a segment left half written (the tab closed,
 * the phone ran out of memory) is not valid and is deleted the next time the folder is read.
 */
export interface SegmentWriter {
  write(samples: Float32Array): void;
  commit(): void;
  abort(): Promise<void>;
}

/** Where the generated segments are kept (ADR-0021 §7): one WAV file per segment, named by its key. */
export interface AudioStore {
  /** Keys of the complete segments of a notebook; incomplete files are deleted. */
  keys(location: AudioLocation): Promise<Set<SegmentKey>>;
  /** Only inside a worker: OPFS writes synchronously there. */
  create(location: AudioLocation, key: SegmentKey, sampleRate: number): Promise<SegmentWriter>;
  /** The WAV of a segment, or null when it is not there. */
  read(location: AudioLocation, key: SegmentKey): Promise<Blob | null>;
  /** Deletes the segments of the notebook that are not in `keep`. */
  retain(location: AudioLocation, keep: ReadonlySet<SegmentKey>): Promise<void>;
  /** Bytes the audio of a notebook takes. */
  size(location: AudioLocation): Promise<number>;
  deleteNotebook(location: AudioLocation): Promise<void>;
  deleteUser(subject: string): Promise<void>;
}
