import { ModelStore } from '@/core/audio/adapters/models/modelStore';
import { SupertonicEngine } from '@/core/audio/adapters/supertonic/supertonicEngine';
import { availableThreads } from '@/core/audio/adapters/supertonic/threads';
import { SyntheticVoiceEngine } from '@/core/audio/adapters/synthetic/syntheticVoiceEngine';
import { SUPERTONIC_F3_INT8, type VoiceDefinition } from '@/core/audio/models/catalog';
import type { VoiceEngine } from '@/core/audio/ports/VoiceEngine';

/** The real voice, or the synthetic one of the E2E stack (VITE_VOICE_ENGINE=synthetic). */
export type VoiceEngineKind = 'supertonic' | 'synthetic';

/** The voice of this build. */
export function voiceEngineKind(setting: string | undefined): VoiceEngineKind {
  return setting === 'synthetic' ? 'synthetic' : 'supertonic';
}

/** The voice of Sprint 4: Supertonic 2 F3 int8 (ADR-0021 §1). */
export const DEFAULT_VOICE: VoiceDefinition = SUPERTONIC_F3_INT8;

/** Time the synthetic voice takes per character, so the E2E tests can stop a generation half way. */
export const SYNTHETIC_MILLISECONDS_PER_CHARACTER = 8;

/**
 * A voice engine. Its `prepare` and `settings` work anywhere; `init` and `synthesize` only in the
 * speech worker, where ONNX Runtime is loaded on demand, so it never reaches the page's bundle.
 */
export function createVoiceEngine(kind: VoiceEngineKind): VoiceEngine {
  if (kind === 'synthetic') {
    return new SyntheticVoiceEngine({
      millisecondsPerCharacter: SYNTHETIC_MILLISECONDS_PER_CHARACTER,
    });
  }
  return new SupertonicEngine({
    voice: DEFAULT_VOICE,
    models: new ModelStore(),
    createRuntime: async (files, load, threads) =>
      (await import('@/core/audio/adapters/supertonic/supertonicRuntime')).createOrtRuntime(
        files,
        load,
        threads,
      ),
    threads: availableThreads(),
  });
}
