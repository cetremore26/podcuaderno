import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { freeBytes } from '@/core/audio/client/storageInfo';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import { sha256Hex } from '@/core/audio/script/segmentKey';
import { buildSpeechScript } from '@/core/audio/script/speechScript';
import { planSpeech } from '@/core/audio/services/GenerateNotebookSpeech';
import { audioStore, missingVoiceBytes, voiceProfile } from '../api/audioDevice';
import type { SavedNotebook } from '../model/types';

/**
 * What this device has of the audio of a notebook: the key of every segment (without loading the
 * voice), the segments already stored, the space they take, the voice still to download and the
 * free space.
 */
export function useAudioStatus(notebook: SavedNotebook, subject: string, enabled: boolean) {
  const script = useMemo(() => buildSpeechScript(notebook), [notebook]);
  const location: AudioLocation = useMemo(
    () => ({ subject, notebookId: notebook.id }),
    [subject, notebook.id],
  );
  const query = useQuery({
    queryKey: ['notebook-audio', subject, notebook.id, notebook.updatedAt],
    queryFn: async () => {
      const store = audioStore();
      const plan = await planSpeech(script, voiceProfile(), sha256Hex);
      const [stored, sizeBytes, voiceBytes, free] = await Promise.all([
        store.keys(location),
        store.size(location),
        missingVoiceBytes().catch(() => 0),
        freeBytes(),
      ]);
      return { plan, stored, sizeBytes, missingVoiceBytes: voiceBytes, freeBytes: free };
    },
    enabled,
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  return { script, location, query };
}
