import type { OptionKey, Question, QuestionBank, RoundMode } from '@shared/types';

export function formatTimerDigital(remainingMs: number): string {
  const clamped = Math.max(0, remainingMs);
  const totalTenths = Math.floor(clamped / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function formatBuzzDelta(deltaMs: number): string {
  const sec = Math.max(0, deltaMs) / 1000;
  return `+${sec.toFixed(2)}s`;
}

export function formatClockTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export function hasQuestionOptions(q: Pick<Question, 'options'>): boolean {
  return Boolean(
    q.options.A.trim() ||
      q.options.B.trim() ||
      q.options.C.trim() ||
      q.options.D.trim()
  );
}

export function getDistinctMalayalamOption(
  q: Pick<Question, 'options' | 'optionsMalayalam'>,
  key: OptionKey
): string | null {
  const ml = q.optionsMalayalam?.[key]?.trim();
  if (!ml) return null;
  if (ml.toLowerCase() === q.options[key].trim().toLowerCase()) return null;
  return ml;
}

export const ROUND_MODE_META: Record<
  RoundMode,
  { label: string; shortLabel: string; accent: string }
> = {
  standby: {
    label: 'Standby',
    shortLabel: 'Standby',
    accent: 'border-slate-500/60 bg-slate-700/40 text-slate-100',
  },
  lifeline: {
    label: 'Lifeline Round',
    shortLabel: 'Lifeline',
    accent: 'border-broadcast-gold/70 bg-broadcast-gold/20 text-broadcast-gold-light',
  },
  buzzer: {
    label: 'Buzzer Round',
    shortLabel: 'Buzzer',
    accent: 'border-broadcast-electric/70 bg-broadcast-electric/20 text-broadcast-electric-light',
  },
  results: {
    label: 'Results / Podium',
    shortLabel: 'Results',
    accent: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200',
  },
};

export const BANK_META: Record<
  QuestionBank,
  { label: string; shortLabel: string; badgeClass: string; hidden?: boolean }
> = {
  round1: {
    label: 'Round 1 (Bomb)',
    shortLabel: 'Round 1',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/45',
  },
  lifeline: {
    label: 'Round 2 (Lifeline)',
    shortLabel: 'Lifeline',
    badgeClass: 'bg-broadcast-gold/15 text-broadcast-gold-light border-broadcast-gold/40',
  },
  buzzer: {
    label: 'Buzzer Round',
    shortLabel: 'Buzzer',
    badgeClass: 'bg-broadcast-electric/15 text-broadcast-electric-light border-broadcast-electric/40',
  },
  tiebreaker: {
    label: 'Tie-Breaker & Reserve',
    shortLabel: 'Tie / Reserve',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    hidden: true,
  },
};
