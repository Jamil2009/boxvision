import { useEffect } from 'react';

/**
 * Keeps the screen on while `active`: the athlete puts the phone down 2–3 m away, and a
 * screen that dims after 30 s would end the session. Browsers drop the lock whenever the page
 * is hidden, so it is taken again when the page comes back. Without the Screen Wake Lock API
 * (older Safari, Firefox) this does nothing; the phone's own setting then applies.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async (): Promise<void> => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) await next.release();
        else lock = next;
      } catch {
        // Denied (battery saver, no user gesture yet): the screen simply follows the OS.
      }
    };
    const onVisibility = (): void => {
      void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release();
      lock = null;
    };
  }, [active]);
}
