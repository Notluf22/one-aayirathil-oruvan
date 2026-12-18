import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  Wifi,
  X,
  ExternalLink,
} from 'lucide-react';
import type { NetworkInfoResponse } from '@shared/types';

interface LanQrModalProps {
  open: boolean;
  onClose: () => void;
  roomPin: string;
}

export function LanQrModal({ open, onClose, roomPin }: LanQrModalProps) {
  const [info, setInfo] = useState<NetworkInfoResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  async function fetchInfo() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/network-info');
      if (!res.ok) throw new Error('Failed to load LAN network info');
      const data = (await res.json()) as NetworkInfoResponse;
      setInfo(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network lookup failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      void fetchInfo();
    }
  }, [open]);

  if (!open) return null;

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // clipboard blocked in non-HTTPS LAN context; ignore silently
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-broadcast-border bg-broadcast-navy shadow-broadcast-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-broadcast-border bg-broadcast-surface/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-broadcast-electric-light" />
            <div>
              <h2 className="text-base font-bold text-white">
                Stage LAN Join & QR Code
              </h2>
              <p className="text-xs text-slate-400">
                Contestants scan to join on local Wi-Fi (max 2 devices per team)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchInfo()}
              className="p-2 rounded-lg border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border/60 text-slate-300"
              title="Refresh LAN info"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border/60 text-slate-300"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {error ? (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : (
            <div className="flex flex-col md:flex-row gap-6 items-center">
              {/* QR Card */}
              <div className="shrink-0 flex flex-col items-center gap-3">
                {info?.playQrDataUrl ? (
                  <div className="p-3 bg-white rounded-2xl shadow-gold-glow">
                    <img
                      src={info.playQrDataUrl}
                      alt="Scan to join /play"
                      className="w-52 h-52 block"
                    />
                  </div>
                ) : (
                  <div className="w-52 h-52 rounded-2xl bg-broadcast-surface border border-broadcast-border flex items-center justify-center text-xs text-slate-400">
                    Generating QR...
                  </div>
                )}

                <div className="w-full rounded-xl bg-broadcast-gold/15 border border-broadcast-gold/40 px-4 py-2.5 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-widest text-broadcast-gold-light font-semibold">
                    <KeyRound className="w-3.5 h-3.5" />
                    Current Room PIN
                  </div>
                  <div className="font-mono text-3xl font-extrabold tracking-[0.28em] text-white mt-0.5">
                    {roomPin}
                  </div>
                </div>
              </div>

              {/* URLs */}
              <div className="flex-1 w-full space-y-3">
                {[
                  {
                    key: 'play',
                    label: 'Contestant Buzzer (/play)',
                    url: info?.playUrl,
                    highlight: true,
                  },
                  {
                    key: 'display',
                    label: 'Stage LED Display (/display)',
                    url: info?.displayUrl,
                  },
                  {
                    key: 'admin',
                    label: 'Quizmaster Console (/admin)',
                    url: info?.adminUrl,
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className={`rounded-xl border p-3 ${
                      item.highlight
                        ? 'bg-broadcast-obsidian border-broadcast-gold/40'
                        : 'bg-broadcast-surface/60 border-broadcast-border'
                    }`}
                  >
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                      {item.label}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <code
                        className={`font-mono text-xs sm:text-sm break-all ${
                          item.highlight
                            ? 'text-broadcast-gold-light font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {item.url ?? 'Loading...'}
                      </code>
                      {item.url && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyText(item.key, item.url!)}
                            className="p-1.5 rounded-lg bg-broadcast-panel hover:bg-broadcast-border text-slate-300"
                            title="Copy URL"
                          >
                            {copiedField === item.key ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg bg-broadcast-panel hover:bg-broadcast-border text-slate-300"
                            title="Open in new tab"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {info && info.lanAddresses.length > 1 && (
                  <div className="rounded-xl bg-broadcast-obsidian/70 border border-broadcast-border/70 px-3 py-2 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">
                      Other detected LAN IPs:{' '}
                    </span>
                    <span className="font-mono">
                      {info.lanAddresses.slice(1).join('  •  ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
