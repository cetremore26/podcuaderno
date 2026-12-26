import { describe, expect, it } from 'vitest';
import { ModelDownloadError, ModelIntegrityError } from '@/core/audio/adapters/models/modelStore';
import type { SpeechSegment } from '@/core/audio/script/types';
import { SegmentGenerationError } from '@/core/audio/services/GenerateNotebookSpeech';
import { describeFailure } from './protocol';

describe('describeFailure', () => {
  it('tells apart each reason a generation stops', () => {
    expect(describeFailure(new ModelDownloadError('u')).code).toBe('download');
    expect(describeFailure(new ModelIntegrityError('u')).code).toBe('damaged');
    expect(describeFailure(new DOMException('full', 'QuotaExceededError')).code).toBe(
      'storage-full',
    );
    expect(describeFailure(new DOMException('x', 'AbortError')).code).toBe('unknown');
    expect(describeFailure('raro')).toEqual({ code: 'unknown', detail: 'raro' });
    const segment = {
      kind: 'topic',
      topicId: 't',
      title: 'Llaves',
      parts: [],
      characters: 0,
    } as SpeechSegment;
    expect(describeFailure(new SegmentGenerationError(segment, new Error('x')))).toMatchObject({
      code: 'segment',
      segmentTitle: 'Llaves',
    });
  });
});
