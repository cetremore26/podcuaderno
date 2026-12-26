import { useCallback } from 'react';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import type { VoiceEngine } from '@/core/audio/ports/VoiceEngine';
import { audioStore, voiceProfile } from '../api/audioDevice';

/** The voice of this build, for its description and attribution. */
export function useVoiceProfile(): VoiceEngine {
  return voiceProfile();
}

/** Deletes the audio of the notebook from this device (B38). */
export function useDeleteNotebookAudio(location: AudioLocation): () => Promise<void> {
  return useCallback(() => audioStore().deleteNotebook(location), [location]);
}
