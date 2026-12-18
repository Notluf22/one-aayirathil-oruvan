import { useEffect, useRef } from 'react';
import type { LifelineStatus, OptionKey, Options, PublicQuestion, Team, TimerState } from '../../../shared/types';
import { OPTION_KEYS } from '../../../shared/types';
import { fmt, useCountdown } from '../lib/useCountdown';

export function Logo({ className = '' }: { className?: string }) {
  return <img src="/logo.webp" srcSet="/logo-sm.webp 560w, /logo.webp 1400w" sizes="(max-width: 700px) 260px, 60vw" alt="One in Thousand — ആയിരത്തിൽ ഒരുവൻ" className={`select-none ${className}`} draggable={false} />;
}

export function TimerRing({ timer, size = 160, onSecond }: { timer: TimerState | null; size?: number; onSecond?: (s: number) => void }) {
  const ms = useCountdown(timer, onSecond);
  if (!timer) return null;
  const frac = timer.durationMs ? ms / timer.durationMs : 0;
  const urgent = ms <= 5000 && ms > 0;
  const done = ms === 0;
  const r = 45;
  const c = 2 * Math.PI * r;
  const color = done ? '#EF4444' : urgent ? '#EF4444' : '#2E8BFF';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="rgba(6,9,19,.85)" stroke="#1A2747" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .1s linear', filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div
        className={`tabular absolute inset-0 flex items-center justify-center font-bold ${urgent ? 'pulse-red text-danger' : done ? 'text-danger' : 'text-white'}`}
        style={{ fontSize: size * (fmt(ms).length > 2 ? 0.26 : 0.36) }}
      >
        {done ? '0' : fmt(ms)}
      </div>
      {!timer.running && !done && (
        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-ink-700 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">paused</div>
      )}
    </div>
  );
}

/** Ticking bomb timer for the floor round. */
export function BombTimer({ timer, size = 220, onSecond }: { timer: TimerState | null; size?: number; onSecond?: (s: number) => void }) {
  const ms = useCountdown(timer, onSecond);
  if (!timer) return null;
  const frac = timer.durationMs ? ms / timer.durationMs : 0;
  const urgent = ms <= 5000 && ms > 0;
  const done = ms === 0;
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      {done && <div className="explode absolute inset-0 rounded-full bg-[radial-gradient(circle,#FDE073,#EF4444_40%,transparent_70%)]" />}
      <svg viewBox="0 0 100 100" className={`h-full w-full ${urgent ? 'shake' : ''}`}>
        {/* fuse */}
        <path d="M62 22 Q72 8 84 12" stroke="#a16207" strokeWidth="3" fill="none" strokeDasharray="40" strokeDashoffset={40 * (1 - frac)} />
        {!done && (
          <circle cx={62 + 22 * frac} cy={22 - 12 * frac} r="3.5" fill="#FDE073" style={{ filter: 'drop-shadow(0 0 4px #F5B82E)' }}>
            <animate attributeName="r" values="2.5;4.5;2.5" dur="0.3s" repeatCount="indefinite" />
          </circle>
        )}
        <rect x="52" y="18" width="14" height="10" rx="2" fill="#26365E" transform="rotate(30 59 23)" />
        <circle cx="45" cy="58" r="34" fill={done ? '#3b0d0d' : '#0B1224'} stroke={urgent || done ? '#EF4444' : '#2E8BFF'} strokeWidth="2.5" />
        <circle cx="34" cy="46" r="8" fill="rgba(255,255,255,.08)" />
      </svg>
      <div
        className={`tabular absolute font-black ${urgent ? 'pulse-red text-danger' : done ? 'text-danger' : 'text-white'}`}
        style={{ fontSize: size * 0.24, left: '45%', top: '58%', transform: 'translate(-50%,-50%)' }}
      >
        {done ? 'BOOM' : fmt(ms)}
      </div>
    </div>
  );
}

export function OptionCard({
  k,
  text,
  textMl,
  state,
  big,
  image,
}: {
  k: OptionKey;
  text: string;
  textMl?: string;
  image?: string;
  state: 'normal' | 'correct' | 'dim' | 'locked' | 'wrong';
  big?: boolean;
}) {
  const styles = {
    normal: 'glass',
    locked: 'border-2 border-gold bg-gradient-to-b from-gold/35 to-amber-900/30 lock-pulse',
    correct: 'border-2 border-win reveal-flash',
    wrong: 'border-2 border-danger bg-gradient-to-b from-red-600/50 to-red-950/50 wrong-shake',
    dim: 'glass opacity-30',
  }[state];
  return (
    <div className={`flex items-center gap-4 rounded-2xl px-5 ${big ? 'py-[calc(1.1rem*var(--fs,1))]' : 'py-3'} transition-all duration-500 ${styles}`}>
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl font-display font-black ${big ? 'h-[calc(4rem*var(--fs,1))] w-[calc(4rem*var(--fs,1))] text-[calc(2.25rem*var(--fs,1))]' : 'h-10 w-10 text-xl'} ${
          state === 'correct' ? 'bg-win text-ink-900' : state === 'wrong' ? 'bg-danger text-white' : 'bg-gradient-to-b from-gold-light to-gold text-ink-900'
        }`}
      >
        {k}
      </div>
      {image && <img src={image} className={`shrink-0 rounded-lg bg-white/5 object-contain ${big ? 'h-[calc(13vh*var(--fs,1))] max-w-[14vw]' : 'h-16 max-w-[30vw]'}`} />}
      <div className="min-w-0 flex-1">
        <div className={`font-semibold leading-tight ${big ? 'text-[calc(2.2vw*var(--fs,1))]' : 'text-lg'}`}>{text}</div>
        {textMl && <div className={`ml text-slate-300 ${big ? 'text-[calc(1.6vw*var(--fs,1))]' : 'text-sm'}`}>{textMl}</div>}
      </div>
      {state === 'locked' && <div className={`shrink-0 rounded-full bg-gold px-3 py-1 font-display font-bold tracking-widest text-ink-900 ${big ? 'text-[1vw]' : 'text-[10px]'}`}>LOCKED</div>}
    </div>
  );
}

export function OptionsGrid({ options, optionsMl, answer, locked, big, images }: { options: Options; optionsMl?: Options | null; answer?: OptionKey | null; locked?: OptionKey | null; big?: boolean; images?: Partial<Record<OptionKey, string>> | null }) {
  const stateFor = (k: OptionKey) => {
    if (answer) return answer === k ? 'correct' : locked === k ? 'wrong' : 'dim';
    return locked === k ? 'locked' : 'normal';
  };
  return (
    <div className={`grid grid-cols-2 ${big ? 'gap-5' : 'gap-3'}`}>
      {OPTION_KEYS.map((k) => (
        <OptionCard key={`${k}-${answer ?? ''}`} k={k} image={images?.[k]} text={options[k]} textMl={optionsMl?.[k]} big={big} state={stateFor(k)} />
      ))}
    </div>
  );
}

export function QuestionText({ q, big }: { q: Pick<PublicQuestion, 'text' | 'textMl'>; big?: boolean }) {
  if (!q.text) return null;
  return (
    <div className="fade-up text-center">
      <div className={`font-bold leading-snug ${big ? 'text-[calc(2.8vw*var(--fs,1))]' : 'text-xl'}`}>{q.text}</div>
      {q.textMl && <div className={`ml mt-3 text-slate-300 ${big ? 'text-[calc(2.1vw*var(--fs,1))]' : 'text-base'}`}>{q.textMl}</div>}
    </div>
  );
}

export function LifelineBadge({ kind, status, small }: { kind: 'poll' | 'friend'; status: LifelineStatus; small?: boolean }) {
  const label = kind === 'poll' ? 'Poll' : 'Friend';
  const icon = kind === 'poll' ? '✋' : '🤝';
  const cls = {
    available: 'border-gold/60 text-gold bg-gold/10',
    requested: 'border-stage-light text-stage-light bg-stage/20 animate-pulse',
    active: 'border-cyan-300 text-cyan-200 bg-cyan-400/20 animate-pulse',
    used: 'border-ink-500 text-slate-600 line-through',
  }[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-semibold ${small ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'} ${cls}`}>
      <span>{icon}</span>
      {label}
    </span>
  );
}

export function TeamStrip({ teams, hotSeatTeamId, activeTeamId, showScores = true }: { teams: Team[]; hotSeatTeamId: number | null; activeTeamId?: number | null; showScores?: boolean }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${teams.length}, minmax(0,1fr))` }}>
      {teams.map((t) => {
        const hot = t.id === hotSeatTeamId || t.id === activeTeamId;
        return (
          <div
            key={t.id}
            className={`glass relative overflow-hidden rounded-xl px-3 pb-2 pt-3 transition ${hot ? 'glow-gold border-gold' : ''} ${t.lockedOut ? 'opacity-40 grayscale' : ''}`}
          >
            <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: t.color }} />
            {hot && <div className="absolute right-2 top-2 text-lg">👑</div>}
            <div className="truncate text-[1.05vw] font-bold">{t.name}</div>
            <div className="truncate text-[0.75vw] text-slate-400">{t.players.filter(Boolean).join(' & ') || '—'}</div>
            <div className="flex items-end justify-between">
              <div className="tabular text-[2.4vw] font-bold leading-none" style={{ color: t.color }}>
                {showScores ? t.score : ''}
              </div>
              <div className="flex flex-col items-end gap-1">
                <LifelineBadge kind="poll" status={t.lifelines.poll} small />
                <LifelineBadge kind="friend" status={t.lifelines.friend} small />
              </div>
            </div>
            {t.lockedOut && <div className="absolute inset-0 flex items-center justify-center text-sm font-black uppercase tracking-widest text-danger">Locked</div>}
          </div>
        );
      })}
    </div>
  );
}

export function Media({ media, className = '', control }: { media: { type: string; url: string } | null | undefined; className?: string; control?: { playing: boolean; restart: number } }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const lastRestart = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !control) return;
    if (lastRestart.current !== null && lastRestart.current !== control.restart) el.currentTime = 0;
    lastRestart.current = control.restart;
    if (control.playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [control?.playing, control?.restart, media?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!media) return null;
  if (media.type === 'image') return <img src={media.url} className={`max-h-full rounded-xl object-contain ${className}`} />;
  if (media.type === 'video') return <video ref={ref} src={media.url} className={`max-h-full rounded-xl ${className}`} playsInline preload="auto" />;
  return <audio ref={ref} src={media.url} preload="auto" />;
}
