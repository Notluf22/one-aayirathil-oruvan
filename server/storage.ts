import fs from 'node:fs';
import path from 'node:path';
import type { ShowState } from '../shared/types.js';
import { createInitialState } from './engine.js';

const FILE = 'show-state.json';
let pending: ReturnType<typeof setTimeout> | null = null;

export function loadState(dir: string): ShowState | null {
  const file = path.join(dir, FILE);
  try {
    if (!fs.existsSync(file)) return null;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<ShowState>;
    const base = createInitialState();
    return { ...base, ...raw, settings: { ...base.settings, ...(raw.settings ?? {}) } } as ShowState;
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
