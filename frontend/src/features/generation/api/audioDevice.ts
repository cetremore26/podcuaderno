import { ModelStore } from '@/core/audio/adapters/models/modelStore';
import { OpfsAudioStore } from '@/core/audio/adapters/opfs/opfsAudioStore';
import {
  createVoiceEngine,
  DEFAULT_VOICE,
  voiceEngineKind,
  type VoiceEngineKind,
} from '@/core/audio/adapters/voiceEngines';
import { voiceFiles } from '@/core/audio/models/catalog';
import type { AudioStore } from '@/core/audio/ports/AudioStore';
import type { VoiceEngine } from '@/core/audio/ports/VoiceEngine';

/** The voice of this build: Supertonic, or the synthetic one of the E2E stack (ADR-0021 §18). */
export const VOICE_ENGINE: VoiceEngineKind = voiceEngineKind(import.meta.env.VITE_VOICE_ENGINE);

let store: AudioStore | null = null;
let voice: VoiceEngine | null = null;

/** The audio kept on this device (OPFS). */
export function audioStore(): AudioStore {
  store ??= new OpfsAudioStore();
  return store;
}

/** The voice, for its settings and `prepare` only: it is loaded inside the speech worker. */
export function voiceProfile(): VoiceEngine {
  voice ??= createVoiceEngine(VOICE_ENGINE);
  return voice;
}

/** Bytes of the voice still to download; nothing for the synthetic voice. */
export function missingVoiceBytes(): Promise<number> {
  if (VOICE_ENGINE === 'synthetic') return Promise.resolve(0);
  return new ModelStore().missingBytes(voiceFiles(DEFAULT_VOICE));
}

/** Deletes the audio of a notebook from this device (B39). */
export async function deleteNotebookAudio(subject: string, notebookId: string): Promise<void> {
  try {
    await audioStore().deleteNotebook({ subject, notebookId });
  } catch {
    // A browser without OPFS has no audio to delete.
  }
}

/** Deletes every notebook audio of a user from this device (account deleted, B39). */
export async function deleteUserAudio(subject: string): Promise<void> {
  try {
    await audioStore().deleteUser(subject);
  } catch {
    // A browser without OPFS has no audio to delete.
  }
}
