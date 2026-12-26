/** Threads for WebAssembly: up to 4 when the page is cross-origin isolated, else 1 (ADR-0018). */
export function availableThreads(
  isolated: boolean = globalThis.crossOriginIsolated,
  cores: number = navigator.hardwareConcurrency,
): number {
  if (!isolated) return 1;
  return Math.max(1, Math.min(4, cores || 1));
}
