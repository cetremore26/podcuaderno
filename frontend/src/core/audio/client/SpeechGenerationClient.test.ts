import { describe, expect, it, vi } from 'vitest';
import type { StartGeneration, WorkerMessage } from '@/core/audio/worker/protocol';
import { SpeechGenerationClient, type WorkerLike } from './SpeechGenerationClient';

class FakeWorker implements WorkerLike {
  onmessage: ((message: MessageEvent<WorkerMessage>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  readonly posted: StartGeneration[] = [];
  terminated = false;

  postMessage(message: StartGeneration): void {
    this.posted.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  say(data: WorkerMessage): void {
    this.onmessage?.({ data } as MessageEvent<WorkerMessage>);
  }
}

const request = {
  script: { notebookId: 'n1', segments: [], skipped: [] },
  location: { subject: 'u1', notebookId: 'n1' },
  engine: 'synthetic' as const,
};

function setup() {
  const workers: FakeWorker[] = [];
  const client = new SpeechGenerationClient(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  });
  const messages: WorkerMessage[] = [];
  return {
    client,
    workers,
    messages,
    listener: (message: WorkerMessage) => messages.push(message),
  };
}

describe('SpeechGenerationClient', () => {
  it('starts a worker with the script and passes on its messages', () => {
    const { client, workers, messages, listener } = setup();
    client.start(request, listener);
    expect(client.running).toBe(true);
    expect(workers[0].posted).toEqual([{ type: 'start', ...request }]);
    workers[0].say({ type: 'engine', threads: 4 });
    expect(messages).toEqual([{ type: 'engine', threads: 4 }]);
    expect(workers[0].terminated).toBe(false);
  });

  it('ends the worker when the generation finishes or fails', () => {
    const { client, workers, messages, listener } = setup();
    client.start(request, listener);
    const finished: WorkerMessage = {
      type: 'event',
      event: { type: 'finished', generatedSegments: 1, seconds: 1, audioSeconds: 2 },
    };
    workers[0].say(finished);
    expect(workers[0].terminated).toBe(true);
    expect(client.running).toBe(false);
    expect(messages).toEqual([finished]);

    client.start(request, listener);
    workers[1].say({ type: 'error', code: 'download', detail: 'x' });
    expect(workers[1].terminated).toBe(true);
    expect(client.running).toBe(false);
  });

  it('pauses by terminating the worker, and ignores it from then on', () => {
    const { client, workers, messages, listener } = setup();
    client.pause();
    client.start(request, listener);
    const worker = workers[0];
    const onmessage = worker.onmessage!;
    client.pause();
    expect(worker.terminated).toBe(true);
    expect(client.running).toBe(false);
    expect(worker.onmessage).toBeNull();
    onmessage({ data: { type: 'engine', threads: 1 } } as MessageEvent<WorkerMessage>);
    expect(messages).toHaveLength(1);
  });

  it('starting again replaces the running worker', () => {
    const { client, workers, listener } = setup();
    client.start(request, listener);
    client.start(request, listener);
    expect(workers[0].terminated).toBe(true);
    expect(client.running).toBe(true);
  });

  it('reports a worker that crashes', () => {
    const { client, workers, messages, listener } = setup();
    client.start(request, listener);
    workers[0].onerror?.({ message: '' } as ErrorEvent);
    expect(messages).toEqual([{ type: 'error', code: 'unknown', detail: 'El worker falló' }]);
    client.start(request, listener);
    workers[1].onerror?.({ message: 'boom' } as ErrorEvent);
    expect(messages.at(-1)).toMatchObject({ detail: 'boom' });
  });

  it('creates a module worker by default', () => {
    const created = vi.fn();
    class StubWorker extends FakeWorker {
      constructor(url: URL, options: WorkerOptions) {
        super();
        created(url.pathname, options);
      }
    }
    vi.stubGlobal('Worker', StubWorker);
    try {
      new SpeechGenerationClient().start(request, () => {});
      expect(created).toHaveBeenCalledWith(expect.stringContaining('speech.worker'), {
        type: 'module',
        name: 'podcuaderno-speech',
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
