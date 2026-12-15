/** Talks to the isolated espeak-ng worker (public/espeak/phonemizer.worker.js). */
export class PhonemizerClient {
  private readonly worker = new Worker('/espeak/phonemizer.worker.js');
  private readonly pending = new Map<
    number,
    { resolve: (p: string[]) => void; reject: (e: Error) => void }
  >();
  private nextId = 1;

  constructor() {
    this.worker.onmessage = (
      event: MessageEvent<{ id: number; phonemes?: string[]; error?: string }>,
    ) => {
      const { id, phonemes, error } = event.data;
      const request = this.pending.get(id);
      if (!request) return;
      this.pending.delete(id);
      if (phonemes) request.resolve(phonemes);
      else request.reject(new Error(error ?? 'Error del fonetizador'));
    };
    this.worker.onerror = (event) => {
      for (const request of this.pending.values()) request.reject(new Error(event.message));
      this.pending.clear();
    };
  }

  phonemize(voice: string, text: string): Promise<string[]> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, voice, text });
    });
  }

  dispose(): void {
    this.worker.terminate();
  }
}
