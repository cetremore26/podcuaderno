import { useQuery } from '@tanstack/react-query';
import { canGenerateSpeech } from '@/core/audio/client/storageInfo';
import { audioStore } from '../api/audioDevice';

/** True when this device keeps some audio of the notebook (B34: «Audio del cuaderno →»). */
export function useHasNotebookAudio(subject: string, notebookId: string): boolean {
  const query = useQuery({
    queryKey: ['notebook-audio', subject, notebookId, 'exists'],
    queryFn: async () => (await audioStore().keys({ subject, notebookId })).size > 0,
    enabled: canGenerateSpeech(),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return query.data ?? false;
}
