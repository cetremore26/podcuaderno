import { useEffect, useState } from 'react';
import type { AudioLocation } from '@/core/audio/ports/AudioStore';
import type { SegmentKey } from '@/core/audio/script/segmentKey';
import { audioStore } from '../api/audioDevice';

/** A `blob:` URL of the WAV of one concept, while it is open (B38, «Escuchar»). */
export function useConceptAudio(location: AudioLocation, key: SegmentKey | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) return undefined;
    let current: string | null = null;
    let cancelled = false;
    void audioStore()
      .read(location, key)
      .then((blob) => {
        if (cancelled || !blob) return;
        current = URL.createObjectURL(blob);
        setUrl(current);
      });
    return () => {
      cancelled = true;
      if (current) URL.revokeObjectURL(current);
      setUrl(null);
    };
  }, [location, key]);
  return url;
}
