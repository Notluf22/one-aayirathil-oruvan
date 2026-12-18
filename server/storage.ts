import fs from 'node:fs';
import path from 'node:path';
import type { ShowState } from '../shared/types.js';
import { LOGO_CLIP, createInitialState } from './engine.js';

const FILE = 'show-state.json';
let pending: ReturnType<typeof setTimeout> | null = null;

export function loadState(dir: string): ShowState | null {
  const file = path.join(dir, FILE);
  try {
    if (!fs.existsSync(file)) return null;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<ShowState>;
    const base = createInitialState();
    // a state file from the older version of this app has a different shape: start clean
    const compatible = Array.isArray(raw.questions) && raw.questions.every((q) => typeof (q as { text?: unknown }).text === 'string') && Array.isArray(raw.teams) && raw.teams.every((t) => Array.isArray((t as { players?: unknown }).players));
    if (!compatible) {
      console.warn('Saved state is from an older app version; starting with the built-in questions.');
      return null;
    }
    return { ...base, ...raw, settings: { ...base.settings, ...(raw.settings ?? {}) }, media: raw.media ?? base.media, lockedOption: raw.lockedOption ?? null, hostMessages: (raw.hostMessages ?? []).map((m) => ({ ...m, from: m.from ?? 'admin' })), clips: [...(raw.clips ?? []).filter((c) => c.id !== LOGO_CLIP.id), LOGO_CLIP].sort((a) => (a.id === LOGO_CLIP.id ? -1 : 0)), playingClip: null } as ShowState;
  } catch (e) {
    console.error('Could not read saved state, starting fresh:', e);
    return null;
  }
}

export function saveStateNow(dir: string, state: ShowState) {
  if (pending) clearTimeout(pending);
  pending = null;
  const file = path.join(dir, FILE);
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify({ ...state, devices: [] }));
    fs.renameSync(tmp, file);
  } catch (e) {
    console.error('Save failed:', e);
  }
}

export function saveStateSoon(dir: string, getState: () => ShowState) {
  if (pending) return;
  pending = setTimeout(() => saveStateNow(dir, getState()), 400);
}
