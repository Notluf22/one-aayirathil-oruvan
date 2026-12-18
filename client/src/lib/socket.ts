import { io, Socket } from 'socket.io-client';
import { useEffect, useState } from 'react';
import type { AdminCommand, CommandResult, PublicState, Role, SfxCue, ShowState } from '../../../shared/types';

export const socket: Socket = io({ transports: ['websocket', 'polling'], upgrade: true });

/** server clock − local clock, so every screen counts down in sync */
let clockOffset = 0;
function syncClock() {
  const t0 = Date.now();
  socket.emit('time:sync', (server: number) => {
    const t1 = Date.now();
    clockOffset = server - (t0 + t1) / 2;
  });
}
socket.on('connect', syncClock);
setInterval(syncClock, 30_000);
export const serverNow = () => Date.now() + clockOffset;

export function useConnected() {
  const [c, setC] = useState(socket.connected);
  useEffect(() => {
    const on = () => setC(true);
    const off = () => setC(false);
    socket.on('connect', on);
    socket.on('disconnect', off);
    return () => {
      socket.off('connect', on);
      socket.off('disconnect', off);
    };
  }, []);
  return c;
}

let lastPublic: PublicState | null = null;
socket.on('state:public', (s: PublicState) => (lastPublic = s));

export function usePublicState() {
  const [s, setS] = useState<PublicState | null>(lastPublic);
  useEffect(() => {
    const h = (x: PublicState) => setS(x);
    socket.on('state:public', h);
    return () => {
      socket.off('state:public', h);
    };
  }, []);
  return s;
}

export function useFullState() {
  const [s, setS] = useState<ShowState | null>(null);
  useEffect(() => {
    const h = (x: ShowState) => setS(x);
    socket.on('state:full', h);
    return () => {
      socket.off('state:full', h);
    };
  }, []);
  return s;
}

export function useSfx(handler: (cue: SfxCue) => void) {
  useEffect(() => {
    socket.on('sfx', handler);
    return () => {
      socket.off('sfx', handler);
    };
  }, [handler]);
}

export function auth(role: Role, secret: string): Promise<CommandResult> {
  return new Promise((res) => socket.emit('auth', { role, secret }, res));
}

/** Re-authenticate automatically after reconnects. */
export function keepAuthed(role: Role, secret: string) {
  const h = () => socket.emit('auth', { role, secret });
  socket.on('connect', h);
  return () => {
    socket.off('connect', h);
  };
}

export function cmd(c: AdminCommand): Promise<CommandResult> {
  return new Promise((res) => socket.emit('admin:cmd', c, res));
}
