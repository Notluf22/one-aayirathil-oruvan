import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@shared/types';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const DEVICE_ID_STORAGE_KEY = 'one_quiz_device_id';
export const ADMIN_TOKEN_STORAGE_KEY = 'one_quiz_admin_token';

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function createAppSocket(options?: {
  adminToken?: string;
  autoConnect?: boolean;
}): AppSocket {
  return io(window.location.origin, {
    autoConnect: options?.autoConnect ?? true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
    transports: ['websocket', 'polling'],
    auth: options?.adminToken ? { adminToken: options.adminToken } : undefined,
  });
}

let sharedSocket: AppSocket | null = null;

export function getSharedSocket(): AppSocket {
  if (!sharedSocket) {
    sharedSocket = createAppSocket();
  }
  return sharedSocket;
}

export interface ConnectionStatus {
  connected: boolean;
  reconnecting: boolean;
  socketId: string | undefined;
  lastError: string | null;
}

export function useSocketConnection(socket: AppSocket): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>({
    connected: socket.connected,
    reconnecting: false,
    socketId: socket.id,
    lastError: null,
  });

  useEffect(() => {
    const onConnect = () => {
      setStatus({
        connected: true,
        reconnecting: false,
        socketId: socket.id,
        lastError: null,
      });
    };

    const onDisconnect = () => {
      setStatus((prev) => ({
        ...prev,
        connected: false,
        reconnecting: true,
        socketId: undefined,
      }));
    };

    const onConnectError = (err: Error) => {
      setStatus((prev) => ({
        ...prev,
        connected: false,
        reconnecting: true,
        lastError: err.message,
      }));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, [socket]);

  return status;
}
