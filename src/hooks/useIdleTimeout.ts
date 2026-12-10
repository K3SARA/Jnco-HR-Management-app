import { useEffect, useRef } from 'react';

const LAST_ACTIVITY_KEY = 'jnco_hr_last_activity_v1';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'] as const;

/** When the user last interacted with this tab (survives reloads within the tab). */
export function getLastActivity(): number | null {
  const raw = sessionStorage.getItem(LAST_ACTIVITY_KEY);
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : null;
}

export function markActivity(at: number = Date.now()) {
  sessionStorage.setItem(LAST_ACTIVITY_KEY, String(at));
}

export function clearActivity() {
  sessionStorage.removeItem(LAST_ACTIVITY_KEY);
}

/**
 * Calls onIdle once the user has not interacted with the page for `timeoutMs`.
 * Only real input counts as activity: background refreshes / live updates do not.
 * Uses wall-clock timestamps, so a sleeping laptop or a throttled background tab
 * is still signed out as soon as it wakes up.
 */
export function useIdleTimeout(enabled: boolean, timeoutMs: number, onIdle: () => void) {
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  useEffect(() => {
    if (!enabled) return;

    let fired = false;
    let lastWrite = 0;
    if (getLastActivity() === null) markActivity();

    const check = () => {
      if (fired) return;
      const last = getLastActivity() ?? Date.now();
      if (Date.now() - last >= timeoutMs) {
        fired = true;
        onIdleRef.current();
      }
    };

    const onActivity = () => {
      if (fired) return;
      const now = Date.now();
      // Expired while away (e.g. laptop asleep): sign out instead of extending.
      const last = getLastActivity() ?? now;
      if (now - last >= timeoutMs) {
        check();
        return;
      }
      // Throttle storage writes (mousemove fires constantly).
      if (now - lastWrite > 5000) {
        lastWrite = now;
        markActivity(now);
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    check();
    const interval = window.setInterval(check, 15_000);
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);

    return () => {
      window.clearInterval(interval);
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  }, [enabled, timeoutMs]);
}
