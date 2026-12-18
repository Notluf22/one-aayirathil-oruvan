import { useEffect, useRef, useState } from 'react';
import type { TimerMode, TimerState } from '@shared/types';

/**
 * Smoothly interpolates server-authoritative TimerState at 60fps between
 * server ticks while snapping cleanly to every authoritative update.
 */
export function useSmoothTimer(timer: TimerState | null | undefined): number {
  const [displayMs, setDisplayMs] = useState<number>(timer?.remainingMs ?? 0);
  const anchorRef = useRef<{
    baseMs: number;
    capturedAt: number;
    running: boolean;
  }>({
    baseMs: timer?.remainingMs ?? 0,
    capturedAt: performance.now(),
    running: Boolean(timer?.running),
  });

  useEffect(() => {
    const baseMs = Math.max(0, timer?.remainingMs ?? 0);
    const running = Boolean(timer?.running);
    anchorRef.current = {
      baseMs,
      capturedAt: performance.now(),
      running,
    };
    setDisplayMs(baseMs);

    if (!running || baseMs <= 0) {
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      const elapsed = Math.max(0, now - anchorRef.current.capturedAt);
      const nextMs = Math.max(0, anchorRef.current.baseMs - elapsed);
      setDisplayMs(nextMs);
      if (nextMs > 0 && anchorRef.current.running) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [timer?.remainingMs, timer?.running, timer?.durationSec, timer?.mode]);

  return displayMs;
}

export function formatCountdown(
  remainingMs: number,
  options?: { forceMinutes?: boolean; mode?: TimerMode }
): string {
  const clamped = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(clamped / 1000);
  const useMinutes =
    options?.forceMinutes ||
    options?.mode === 'meet_a_friend' ||
    totalSeconds >= 60;

  if (useMinutes) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  return totalSeconds.toString().padStart(2, '0');
}
