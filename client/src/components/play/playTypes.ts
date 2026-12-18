import type { Team } from '@shared/types';
import { createDefaultTeams } from '@shared/sampleData';

export const PLAY_SESSION_STORAGE_KEY = 'one_quiz_play_session_v1';
export const PLAY_CLICK_SOUND_STORAGE_KEY = 'one_quiz_play_click_sound_v1';

export interface StoredPlaySession {
  teamId: number;
  playerName: string;
  roomPin: string;
}

export interface ToastNotice {
  id: number;
  tone: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

export function loadStoredPlaySession(): StoredPlaySession | null {
  try {
    const raw = window.localStorage.getItem(PLAY_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPlaySession>;
    if (
      typeof parsed.teamId === 'number' &&
      Number.isFinite(parsed.teamId) &&
      typeof parsed.roomPin === 'string' &&
      parsed.roomPin.length > 0
    ) {
      return {
        teamId: parsed.teamId,
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName : '',
        roomPin: parsed.roomPin,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredPlaySession(session: StoredPlaySession): void {
  try {
    window.localStorage.setItem(PLAY_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearStoredPlaySession(): void {
  try {
    window.localStorage.removeItem(PLAY_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadClickSoundEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(PLAY_CLICK_SOUND_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveClickSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(PLAY_CLICK_SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function getDefaultTeamsFallback(): Team[] {
  return createDefaultTeams();
}

export function formatTimerClock(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  return `${secs}s`;
}

export function formatTimerMmSs(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDeltaSeconds(deltaMs: number): string {
  const clamped = Math.max(0, deltaMs);
  return (clamped / 1000).toFixed(2);
}

export interface RankedTeam {
  team: Team;
  rank: number;
  tied: boolean;
}

export function computeRankedTeams(teams: Team[]): RankedTeam[] {
  const sorted = [...teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.id - b.id;
  });

  const scoreCounts = new Map<number, number>();
  for (const t of sorted) {
    scoreCounts.set(t.score, (scoreCounts.get(t.score) ?? 0) + 1);
  }

  let currentRank = 1;
  return sorted.map((team, index) => {
    if (index > 0 && team.score < sorted[index - 1].score) {
      currentRank = index + 1;
    }
    return {
      team,
      rank: currentRank,
      tied: (scoreCounts.get(team.score) ?? 0) > 1,
    };
  });
}

export function getOrdinalLabel(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration environments
  }
}
