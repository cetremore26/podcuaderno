/** Keeps the screen on while a long run is going (Safari 16.4+, Chrome). Returns a release function. */
export async function keepScreenOn(): Promise<() => void> {
  const nav = navigator as Navigator & {
    wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinel> };
  };
  if (!nav.wakeLock) return () => {};
  let sentinel: WakeLockSentinel | null = null;
  const acquire = async () => {
    try {
      sentinel = await nav.wakeLock!.request('screen');
    } catch {
      sentinel = null;
    }
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') void acquire();
  };
  await acquire();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    void sentinel?.release();
  };
}
