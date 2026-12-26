import { describe, expect, it, vi } from 'vitest';
import { SupertonicEngine } from '@/core/audio/adapters/supertonic/supertonicEngine';
import { SyntheticVoiceEngine } from '@/core/audio/adapters/synthetic/syntheticVoiceEngine';
import { createVoiceEngine, voiceEngineKind } from './voiceEngines';

vi.mock('@/core/audio/adapters/supertonic/supertonicRuntime', () => ({
  createOrtRuntime: vi.fn(() => Promise.reject(new Error('sin ONNX Runtime en las pruebas'))),
}));

describe('voice engines', () => {
  it('uses the synthetic voice only when the build asks for it', () => {
    expect(voiceEngineKind('synthetic')).toBe('synthetic');
    expect(voiceEngineKind(undefined)).toBe('supertonic');
    expect(voiceEngineKind('otra')).toBe('supertonic');
    expect(createVoiceEngine('synthetic')).toBeInstanceOf(SyntheticVoiceEngine);
  });

  it('builds Supertonic F3 int8 and loads ONNX Runtime only when it starts', async () => {
    const engine = createVoiceEngine('supertonic');
    expect(engine).toBeInstanceOf(SupertonicEngine);
    expect(engine.settings.voice).toBe('supertonic-2-F3-int8');
    const options = (
      engine as unknown as { options: { createRuntime: (...args: unknown[]) => Promise<unknown> } }
    ).options;
    await expect(
      options.createRuntime({}, () => Promise.resolve(new ArrayBuffer(0)), 1),
    ).rejects.toThrow('sin ONNX Runtime');
  });
});
