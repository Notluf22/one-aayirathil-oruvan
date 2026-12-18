import { useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export interface WakeLockStatus {
  supported: boolean;
  active: boolean;
}

export function useWakeLock(enabled: boolean): WakeLockStatus {
  const supported =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock?.request);

  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!supported || !enabled) {
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => undefined);
        sentinelRef.current = null;
      }
      setActive(false);
      return;
    }

    let cancelled = false;

    const handleRelease = () => {
      sentinelRef.current = null;
      if (!cancelled) {
        setActive(false);
      }
    };

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) {
        setActive(true);
        return;
      }
      try {
        const nav = navigator as unknown as NavigatorWithWakeLock;
        const sentinel = await nav.wakeLock?.request('screen');
        if (!sentinel) return;
        if (cancelled) {
          void sentinel.release().catch(() => undefined);
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', handleRelease);
        setActive(true);
      } catch {
        // Silent graceful fallback if battery saver, iOS Safari restriction, or HTTP blocks Wake Lock
        if (!cancelled) {
          setActive(false);
        }
      }
    };

    void requestLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current) {
        current.removeEventListener?.('release', handleRelease);
        void current.release().catch(() => undefined);
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
