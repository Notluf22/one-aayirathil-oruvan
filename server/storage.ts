import fs from 'fs';
import path from 'path';
import { PersistedShowState } from '../shared/types';

export function resolveDataDir(): string {
  const envDir = process.env.DATA_DIR?.trim();
  return envDir ? path.resolve(envDir) : path.resolve(process.cwd(), 'data');
}

export const DATA_DIR = resolveDataDir();
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const STATE_FILE = path.join(DATA_DIR, 'show-state.json');

export class ShowStorage {
  private readonly stateFilePath: string;
  private readonly mediaDirPath: string;
  private saveTimer: NodeJS.Timeout | null = null;
  private pendingState: PersistedShowState | null = null;

  constructor(stateFilePath?: string, mediaDirPath?: string) {
    const baseDir = resolveDataDir();
    this.stateFilePath = stateFilePath ?? path.join(baseDir, 'show-state.json');
    this.mediaDirPath = mediaDirPath ?? path.join(baseDir, 'media');
    this.ensureDirs();
  }

  public ensureDirs(): void {
    const stateDir = path.dirname(this.stateFilePath);
    if (!fs.existsSync(stateDir)) {
      fs.mkdirSync(stateDir, { recursive: true });
    }
    if (!fs.existsSync(this.mediaDirPath)) {
      fs.mkdirSync(this.mediaDirPath, { recursive: true });
    }
  }

  public getStateFilePath(): string {
    return this.stateFilePath;
  }

  public getMediaDir(): string {
    this.ensureDirs();
    return this.mediaDirPath;
  }

  public load(): PersistedShowState | null {
    try {
      if (!fs.existsSync(this.stateFilePath)) {
        return null;
      }
      const raw = fs.readFileSync(this.stateFilePath, 'utf-8');
      if (!raw.trim()) {
        return null;
      }
      const parsed = JSON.parse(raw) as PersistedShowState;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.teams)) {
        return null;
      }
      return parsed;
    } catch (err) {
      console.error('[storage] Failed to load show-state.json:', err);
      return null;
    }
  }

  public scheduleSave(state: PersistedShowState, debounceMs = 250): void {
    this.pendingState = state;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      this.flush();
    }, debounceMs);
  }

  public flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.pendingState) {
      return;
    }
    const stateToWrite = this.pendingState;
    this.pendingState = null;
    this.writeAtomic(stateToWrite);
  }

  public writeAtomic(state: PersistedShowState): void {
    try {
      this.ensureDirs();
      const tmpPath = `${this.stateFilePath}.${process.pid}.${Date.now()}.tmp`;
      const json = JSON.stringify(state, null, 2);
      fs.writeFileSync(tmpPath, json, 'utf-8');
      try {
        fs.renameSync(tmpPath, this.stateFilePath);
      } catch {
        // Windows fallback if destination is briefly locked
        fs.copyFileSync(tmpPath, this.stateFilePath);
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore temp cleanup failure
        }
      }
    } catch (err) {
      console.error('[storage] Failed to save show-state.json:', err);
    }
  }
}
