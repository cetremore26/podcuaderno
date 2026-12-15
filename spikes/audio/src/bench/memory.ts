/**
 * Peak memory of the page, sampled every few seconds. Only Chromium exposes it
 * (`measureUserAgentSpecificMemory` needs crossOriginIsolated); Safari reports "n/d" (plan §5.3).
 */
export class MemorySampler {
  private peakBytes = 0;
  private peakHeapBytes = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private measuring = false;

  start(intervalMs = 5000): void {
    this.sample();
    this.timer = setInterval(() => this.sample(), intervalMs);
  }

  /** Stops and returns the peaks in MB (null where the browser cannot tell). */
  stop(): { totalMB: number | null; heapMB: number | null } {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.readHeap();
    return {
      totalMB: this.peakBytes ? Math.round(this.peakBytes / 1_048_576) : null,
      heapMB: this.peakHeapBytes ? Math.round(this.peakHeapBytes / 1_048_576) : null,
    };
  }

  private sample(): void {
    this.readHeap();
    const perf = performance as Performance & {
      measureUserAgentSpecificMemory?: () => Promise<{ bytes: number }>;
    };
    if (this.measuring || !crossOriginIsolated || !perf.measureUserAgentSpecificMemory) return;
    this.measuring = true;
    perf
      .measureUserAgentSpecificMemory()
      .then((result) => (this.peakBytes = Math.max(this.peakBytes, result.bytes)))
      .catch(() => undefined)
      .finally(() => (this.measuring = false));
  }

  private readHeap(): void {
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    if (memory) this.peakHeapBytes = Math.max(this.peakHeapBytes, memory.usedJSHeapSize);
  }
}
