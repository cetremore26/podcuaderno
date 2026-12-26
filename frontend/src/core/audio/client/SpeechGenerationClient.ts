import type { StartGeneration, WorkerMessage } from '@/core/audio/worker/protocol';

/** The part of a Worker the client uses; the tests replace it. */
export interface WorkerLike {
  onmessage: ((message: MessageEvent<WorkerMessage>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: StartGeneration): void;
  terminate(): void;
}

export type WorkerFactory = () => WorkerLike;

const speechWorker: WorkerFactory = () =>
  new Worker(new URL('../worker/speech.worker.ts', import.meta.url), {
    type: 'module',
    name: 'podcuaderno-speech',
  }) as unknown as WorkerLike;

/**
 * Runs one generation in the speech worker and passes on what it says. Pausing terminates the
 * worker: the memory of the model is freed at once and every segment already written is kept
 * (ADR-0021 §9).
 */
export class SpeechGenerationClient {
  private readonly createWorker: WorkerFactory;
  private worker: WorkerLike | null = null;

  constructor(createWorker: WorkerFactory = speechWorker) {
    this.createWorker = createWorker;
  }

  get running(): boolean {
    return this.worker !== null;
  }

  start(request: Omit<StartGeneration, 'type'>, listener: (message: WorkerMessage) => void): void {
    this.pause();
    const worker = this.createWorker();
    this.worker = worker;
    worker.onmessage = ({ data }) => {
      const ended =
        data.type === 'error' || (data.type === 'event' && data.event.type === 'finished');
      if (ended) this.stop(worker);
      listener(data);
    };
    worker.onerror = (event) => {
      this.stop(worker);
      listener({ type: 'error', code: 'unknown', detail: event.message || 'El worker falló' });
    };
    worker.postMessage({ type: 'start', ...request });
  }

  pause(): void {
    if (this.worker) this.stop(this.worker);
  }

  private stop(worker: WorkerLike): void {
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
    this.worker = null;
  }
}
