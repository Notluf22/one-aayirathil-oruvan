import { useEffect, useRef, useState } from 'react';
import type { TimerState } from '../../../shared/types';
import { serverNow } from './socket';

/** Remaining ms for a server timer, updated every animation frame (throttled to ~10fps). */
export function useCountdown(timer: TimerState | null, onSecond?: (s: number) => void) {
  const [ms, setMs] = useState(0);
  const lastSec = useRef<number | null>(null);
  useEffect(() => {
    if (!timer) {
      setMs(0);
      return;
    }
    if (!timer.running || timer.endsAt === null) {
      setMs(timer.remainingMs);
      return;
    }
    const id = setInterval(() => {
      const r = Math.max(0, timer.endsAt! - serverNow());
      setMs(r);
      const sec = Math.ceil(r / 1000);
      if (sec !== lastSec.current) {
        lastSec.current = sec;
        onSecond?.(sec);
      }
    }, 100);
    return () => clearInterval(id);
  }, [timer, onSecond]);
  return ms;
}

export function fmt(ms: number) {
  const s = Math.ceil(ms / 1000);
  if (s >= 60) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return String(s);
}
