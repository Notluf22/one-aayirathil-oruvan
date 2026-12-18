import type { TimerMode } from '@shared/types';
import { formatCountdown } from './useSmoothTimer';

interface CircularTimerProps {
  remainingMs: number;
  durationSec: number;
  running: boolean;
  mode?: TimerMode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  accentColor?: string;
  label?: string;
}

const SIZE_CONFIG = {
  sm: { box: 84, stroke: 6, text: 'text-2xl', sub: 'text-[9px]' },
  md: { box: 112, stroke: 7, text: 'text-3xl', sub: 'text-[10px]' },
  lg: { box: 184, stroke: 10, text: 'text-6xl', sub: 'text-xs' },
  xl: { box: 268, stroke: 13, text: 'text-7xl', sub: 'text-sm' },
};

export function CircularTimer({
  remainingMs,
  durationSec,
  running,
  mode,
  size = 'md',
  accentColor,
  label,
}: CircularTimerProps) {
  const cfg = SIZE_CONFIG[size];
  const totalMs = Math.max(1000, durationSec * 1000);
  const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const isDanger = remainingMs <= 5000;
  const isExpired = remainingMs <= 0;

  const radius = (cfg.box - cfg.stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const ringStroke = isDanger
    ? '#EF4444'
    : accentColor
      ? accentColor
      : running
        ? '#2E8BFF'
        : '#F5B82E';

  const formatted = formatCountdown(remainingMs, { mode });

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full ${
        isDanger && (running || isExpired) ? 'display-danger-pulse' : ''
      }`}
      style={{ width: cfg.box, height: cfg.box }}
    >
      {/* Subtle ambient glow backdrop */}
      <div
        className="pointer-events-none absolute inset-1 rounded-full transition-colors duration-300"
        style={{
          background: isDanger
            ? 'radial-gradient(circle, rgba(239,68,68,0.22) 0%, rgba(11,18,36,0.92) 72%)'
            : 'radial-gradient(circle, rgba(46,139,255,0.16) 0%, rgba(11,18,36,0.92) 72%)',
        }}
      />

      <svg
        width={cfg.box}
        height={cfg.box}
        className="-rotate-90 drop-shadow-[0_0_12px_rgba(0,0,0,0.6)]"
      >
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth={cfg.stroke}
        />
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          fill="none"
          stroke={ringStroke}
          strokeWidth={cfg.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            filter: isDanger
              ? 'drop-shadow(0 0 10px rgba(239,68,68,0.85))'
              : `drop-shadow(0 0 8px ${ringStroke}AA)`,
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-mono font-bold tracking-tight tabular-nums leading-none transition-colors duration-200 ${
            cfg.text
          } ${
            isDanger
              ? 'text-red-400 animate-pulse'
              : 'text-white'
          }`}
        >
          {formatted}
        </span>
        {label && (
          <span
            className={`mt-1 uppercase tracking-[0.2em] font-semibold ${cfg.sub} ${
              isDanger ? 'text-red-300' : 'text-slate-400'
            }`}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

interface LinearTimerBarProps {
  remainingMs: number;
  durationSec: number;
  running: boolean;
}

export function LinearTimerBar({
  remainingMs,
  durationSec,
  running,
}: LinearTimerBarProps) {
  const totalMs = Math.max(1000, durationSec * 1000);
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const isDanger = remainingMs <= 5000;

  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90 ring-1 ring-white/10">
      <div
        className={`h-full rounded-full transition-colors duration-200 ${
          isDanger
            ? 'bg-gradient-to-r from-red-600 via-red-500 to-rose-400 shadow-[0_0_18px_rgba(239,68,68,0.9)]'
            : running
              ? 'bg-gradient-to-r from-broadcast-electric via-sky-400 to-broadcast-gold shadow-[0_0_18px_rgba(46,139,255,0.75)]'
              : 'bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light shadow-[0_0_14px_rgba(245,184,46,0.55)]'
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
