import os from 'os';
import QRCode from 'qrcode';
import { NetworkInfoResponse } from '../shared/types';

function scoreAddress(ip: string): number {
  if (ip.startsWith('192.168.')) return 3;
  if (ip.startsWith('10.')) return 2;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 1;
  return 0;
}

export function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local')
  ) {
    return true;
  }

  // RFC1918 private IPv4 ranges + link-local
  if (
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.startsWith('169.254.') ||
    host.startsWith('127.')
  ) {
    return true;
  }

  return false;
}

export function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isPublicOrigin(raw: string | undefined): boolean {
  const normalized = normalizeOrigin(raw);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return !isLocalOrPrivateHost(parsed.hostname);
  } catch {
    return false;
  }
}

export function getLanIPv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    const lowerName = name.toLowerCase();
    // Deprioritize common virtual adapters
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('virtual') ||
      lowerName.includes('docker') ||
      lowerName.includes('wsl') ||
      lowerName.includes('vmware') ||
      lowerName.includes('vbox');

    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal && entry.address) {
        if (!isVirtual) {
          addresses.unshift(entry.address);
        } else {
          addresses.push(entry.address);
        }
      }
    }
  }

  // Deduplicate and sort with private LAN ranges preferred
  const unique = Array.from(new Set(addresses));
  unique.sort((a, b) => scoreAddress(b) - scoreAddress(a));
  return unique;
}

export async function getNetworkInfo(
  port: number,
  requestOrigin?: string
): Promise<NetworkInfoResponse> {
  const lanAddresses = getLanIPv4Addresses();
  const lanPlayUrls = lanAddresses.map((ip) => `http://${ip}:${port}/play`);

  const envPublicUrl = process.env.PUBLIC_URL?.trim().replace(/\/+$/, '');
  const normalizedPublicOrigin = isPublicOrigin(requestOrigin)
    ? normalizeOrigin(requestOrigin)
    : null;

  let primaryUrl: string;
  if (envPublicUrl) {
    primaryUrl = envPublicUrl;
  } else if (normalizedPublicOrigin) {
    primaryUrl = normalizedPublicOrigin;
  } else {
    const primaryHost = lanAddresses[0] || 'localhost';
    primaryUrl = `http://${primaryHost}:${port}`;
  }

  const playUrl = `${primaryUrl}/play`;
  const displayUrl = `${primaryUrl}/display`;
  const adminUrl = `${primaryUrl}/admin`;

  const playQrDataUrl = await QRCode.toDataURL(playUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0A0E1A',
      light: '#FFFFFF',
    },
  });

  return {
    port,
    primaryUrl,
    playUrl,
    displayUrl,
    adminUrl,
    lanAddresses: lanPlayUrls,
    playQrDataUrl,
  };
}
