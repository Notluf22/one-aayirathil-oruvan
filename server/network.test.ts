import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { GameEngine } from './gameEngine';
import { getNetworkInfo, isPublicOrigin } from './network';
import { ShowStorage } from './storage';

describe('Cloud network & persistence helpers', () => {
  const originalEnv = {
    PUBLIC_URL: process.env.PUBLIC_URL,
    DATA_DIR: process.env.DATA_DIR,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ROOM_PIN: process.env.ROOM_PIN,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('classifies public vs local/private origins accurately', () => {
    expect(isPublicOrigin('https://one-quiz.onrender.com')).toBe(true);
    expect(isPublicOrigin('https://quiz.jesusyouth.org:8443')).toBe(true);
    expect(isPublicOrigin('http://localhost:3000')).toBe(false);
    expect(isPublicOrigin('http://127.0.0.1:3000')).toBe(false);
    expect(isPublicOrigin('http://[::1]:3000')).toBe(false);
    expect(isPublicOrigin('http://192.168.1.42:3000')).toBe(false);
    expect(isPublicOrigin('http://10.0.0.5:3000')).toBe(false);
    expect(isPublicOrigin('http://172.16.0.9:3000')).toBe(false);
    expect(isPublicOrigin('http://stage-laptop.local:3000')).toBe(false);
  });

  it('uses PUBLIC_URL when configured and strips trailing slashes', async () => {
    process.env.PUBLIC_URL = 'https://one-finale.example.com///';

    const info = await getNetworkInfo(3000, 'http://localhost:3000');
    expect(info.primaryUrl).toBe('https://one-finale.example.com');
    expect(info.playUrl).toBe('https://one-finale.example.com/play');
    expect(info.displayUrl).toBe('https://one-finale.example.com/display');
    expect(info.adminUrl).toBe('https://one-finale.example.com/admin');
    expect(info.playQrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('uses forwarded public requestOrigin when PUBLIC_URL is not set', async () => {
    delete process.env.PUBLIC_URL;

    const info = await getNetworkInfo(3000, 'https://one-aayirathil.onrender.com');
    expect(info.primaryUrl).toBe('https://one-aayirathil.onrender.com');
    expect(info.playUrl).toBe('https://one-aayirathil.onrender.com/play');
    expect(info.displayUrl).toBe('https://one-aayirathil.onrender.com/display');
    expect(info.adminUrl).toBe('https://one-aayirathil.onrender.com/admin');
    expect(info.playQrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('falls back to LAN IPv4 detection when requestOrigin is localhost or private IP', async () => {
    delete process.env.PUBLIC_URL;

    const localInfo = await getNetworkInfo(3000, 'http://localhost:3000');
    expect(localInfo.primaryUrl).toMatch(/^http:\/\/.+:3000$/);
    expect(localInfo.playUrl).toBe(`${localInfo.primaryUrl}/play`);

    const privateInfo = await getNetworkInfo(3000, 'http://192.168.1.99:3000');
    expect(privateInfo.primaryUrl).toBe(localInfo.primaryUrl);
  });

  it('persists show-state.json and media directory under custom DATA_DIR', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'one-quiz-data-'));
    try {
      process.env.DATA_DIR = tmpDir;
      const storage = new ShowStorage();

      expect(storage.getStateFilePath()).toBe(path.join(tmpDir, 'show-state.json'));
      expect(storage.getMediaDir()).toBe(path.join(tmpDir, 'media'));
      expect(fs.existsSync(path.join(tmpDir, 'media'))).toBe(true);

      const engine = new GameEngine({ enableTimerInterval: false });
      engine.adjustScore(1, 25);
      storage.writeAtomic(engine.exportState());

      const loaded = storage.load();
      expect(loaded).not.toBeNull();
      expect(loaded?.teams.find((t) => t.id === 1)?.score).toBe(25);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('seeds ADMIN_PASSWORD and 4-digit ROOM_PIN from env only on fresh boot', () => {
    process.env.ADMIN_PASSWORD = 'super-secret-cloud-pass';
    process.env.ROOM_PIN = '2026';

    const fresh = new GameEngine({ enableTimerInterval: false });
    const adminState = fresh.getAdminState();
    expect(adminState.settings.adminPassword).toBe('super-secret-cloud-pass');
    expect(adminState.settings.roomPin).toBe('2026');

    // Invalid non-4-digit PIN falls back to default 1000
    process.env.ROOM_PIN = 'abc';
    const invalidPinEngine = new GameEngine({ enableTimerInterval: false });
    expect(invalidPinEngine.getAdminState().settings.roomPin).toBe('1000');

    // Persisted state takes precedence over env vars
    process.env.ADMIN_PASSWORD = 'different-password';
    process.env.ROOM_PIN = '9999';
    const hydrated = new GameEngine({
      initialState: fresh.exportState(),
      enableTimerInterval: false,
    });
    expect(hydrated.getAdminState().settings.adminPassword).toBe(
      'super-secret-cloud-pass'
    );
    expect(hydrated.getAdminState().settings.roomPin).toBe('2026');
  });
});
