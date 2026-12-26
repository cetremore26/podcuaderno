/// <reference lib="webworker" />
/*
 * The speech worker (ADR-0021 §9): the use case, the voice engine, the model store and the OPFS
 * writes all live here, so the audio never crosses to the page. Pausing terminates the worker.
 * Left out of unit coverage (sonar-project.properties): it only wires tested pieces together and
 * the E2E tests run it.
 */
import { OpfsAudioStore } from '@/core/audio/adapters/opfs/opfsAudioStore';
import { availableThreads } from '@/core/audio/adapters/supertonic/threads';
import { createVoiceEngine } from '@/core/audio/adapters/voiceEngines';
import { sha256Hex } from '@/core/audio/script/segmentKey';
import { GenerateNotebookSpeech } from '@/core/audio/services/GenerateNotebookSpeech';
import { describeFailure, type StartGeneration, type WorkerMessage } from './protocol';

const scope = self as unknown as DedicatedWorkerGlobalScope;

function post(message: WorkerMessage): void {
  scope.postMessage(message);
}

scope.onmessage = async (message: MessageEvent<StartGeneration>) => {
  const request = message.data;
  const voice = createVoiceEngine(request.engine);
  post({ type: 'engine', threads: request.engine === 'synthetic' ? 1 : availableThreads() });
  try {
    const service = new GenerateNotebookSpeech(voice, new OpfsAudioStore(), sha256Hex);
    await service.execute(request.script, request.location, (event) =>
      post({ type: 'event', event }),
    );
  } catch (error) {
    post({ type: 'error', ...describeFailure(error) });
  } finally {
    await voice.dispose();
  }
};
