import { ModelDownloadError, ModelIntegrityError } from '@/core/audio/adapters/models/modelStore';
import type { VoiceEngineKind } from '@/core/audio/adapters/voiceEngines';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import type { SpeechScript } from '@/core/audio/script/types';
import {
  type GenerationEvent,
  SegmentGenerationError,
} from '@/core/audio/services/GenerateNotebookSpeech';

/** The page asks the speech worker to generate a script (ADR-0021 §9). */
export interface StartGeneration {
  readonly type: 'start';
  readonly script: SpeechScript;
  readonly location: AudioLocation;
  readonly engine: VoiceEngineKind;
}

/** Why a generation stopped: each one has its own message on the page (B37). */
export type GenerationErrorCode = 'download' | 'damaged' | 'storage-full' | 'segment' | 'unknown';

export interface GenerationFailure {
  readonly code: GenerationErrorCode;
  /** The segment the engine failed on, for «No pudimos generar «Llaves»». */
  readonly segmentTitle?: string;
  readonly detail: string;
}

/** What the worker tells the page; audio never crosses, only progress. */
export type WorkerMessage =
  | { readonly type: 'engine'; readonly threads: number }
  | { readonly type: 'event'; readonly event: GenerationEvent }
  | ({ readonly type: 'error' } & GenerationFailure);

export function describeFailure(error: unknown): GenerationFailure {
  const detail = String(error);
  if (error instanceof ModelDownloadError) return { code: 'download', detail };
  if (error instanceof ModelIntegrityError) return { code: 'damaged', detail };
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return { code: 'storage-full', detail };
  }
  if (error instanceof SegmentGenerationError) {
    return { code: 'segment', segmentTitle: error.segment.title, detail };
  }
  return { code: 'unknown', detail };
}
