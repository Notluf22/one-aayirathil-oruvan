import {
  BookOpen,
  ClipboardList,
  ExternalLink,
  Keyboard,
  LogOut,
  Monitor,
  QrCode,
  Radio,
  Settings,
  Smartphone,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { RoundMode } from '@shared/types';
import type { ConnectionStatus } from '../../lib/socket';
import { ROUND_MODE_META } from './adminUtils';

export type AdminTab = 'live' | 'questions' | 'settings';

interface AdminHeaderProps {
  showTitle: string;
  roundMode: RoundMode;
  roomPin: string;
  connection: ConnectionStatus;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onRoundModeChange: (mode: RoundMode) => void;
  sfxEnabled: boolean;
  sfxVolume: number;
  onToggleSfx: () => void;
  onVolumeChange: (vol: number) => void;
  onOpenQr: () => void;
  onOpenShortcuts: () => void;
  onLogout: () => void;
  pendingLifelineCount: number;
  questionCount: number;
}

const ROUND_MODES: RoundMode[] = ['standby', 'lifeline', 'buzzer', 'results'];

export function AdminHeader({
  showTitle,
  roundMode,
  roomPin,
  connection,
  activeTab,
  onTabChange,
  onRoundModeChange,
  sfxEnabled,
  sfxVolume,
  onToggleSfx,
  onVolumeChange,
  onOpenQr,
  onOpenShortcuts,
  onLogout,
  pendingLifelineCount,
  questionCount,
}: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-broadcast-border bg-broadcast-navy/95 backdrop-blur-md shadow-lg">
      {/* Top Studio Bar */}
      <div className="px-3 lg:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Brand & Connection */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-broadcast-gold-light via-broadcast-gold to-broadcast-gold-dark flex items-center justify-center text-broadcast-obsidian font-display font-black text-sm shadow-gold-glow shrink-0">
              1
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold tracking-wide gold-text-gradient truncate max-w-[200px] xl:max-w-[260px]">
                {showTitle || 'ONE | Aayirathil Oruvan'}
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
                Game-Master Console
              </div>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
              connection.connected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse'
            }`}
          >
            {connection.connected ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span>
              {connection.connected
                ? 'LIVE'
                : connection.reconnecting
                  ? 'RECONNECTING'
                  : 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* Round Mode Switcher Pills */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-broadcast-obsidian/90 border border-broadcast-border">
          {ROUND_MODES.map((mode) => {
            const meta = ROUND_MODE_META[mode];
            const isActive = roundMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onRoundModeChange(mode)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                  isActive
                    ? `${meta.accent} shadow-sm`
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-broadcast-surface/60'
                }`}
              >
                <span className="hidden xl:inline">{meta.label}</span>
                <span className="xl:hidden">{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Right Stage Tools & Dual-Audio Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Open /display and /play */}
          <a
            href="/display"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-broadcast-gold/35 bg-broadcast-gold/10 hover:bg-broadcast-gold/20 text-broadcast-gold-light text-xs font-semibold transition"
            title="Open Stage Display in new tab"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">/display</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>

          <a
            href="/play"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-broadcast-electric/35 bg-broadcast-electric/10 hover:bg-broadcast-electric/20 text-broadcast-electric-light text-xs font-semibold transition"
            title="Open Contestant Buzzer in new tab"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">/play</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>

          <a
            href="/cues"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold transition"
            title="Open Master Cue Sheet & Audio Requirements in new tab"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Cue Sheet</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>

          {/* LAN QR Modal */}
          <button
            type="button"
            onClick={onOpenQr}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-broadcast-border bg-broadcast-panel hover:border-broadcast-gold/60 text-slate-100 text-xs font-semibold transition"
            title="Show LAN Join URL, QR Code & Room PIN"
          >
            <QrCode className="w-3.5 h-3.5 text-broadcast-gold-light" />
            <span className="hidden md:inline">QR</span>
            <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-broadcast-obsidian text-broadcast-gold-light border border-broadcast-gold/30">
              PIN {roomPin}
            </span>
          </button>

          {/* Dual-Audio Local SFX Toggle & Volume */}
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-broadcast-border bg-broadcast-obsidian/80">
            <button
              type="button"
              onClick={onToggleSfx}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold transition ${
                sfxEnabled
                  ? 'text-emerald-300 bg-emerald-500/15'
                  : 'text-slate-400 bg-slate-700/30'
              }`}
              title="Toggle Admin local Web Audio SFX monitor"
            >
              {sfxEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                SFX {sfxEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
              aria-label="Admin SFX volume"
              className="w-16 accent-broadcast-gold cursor-pointer h-1.5"
              title={`Local SFX Volume: ${Math.round(sfxVolume * 100)}%`}
            />
          </div>

          {/* Keyboard Shortcuts */}
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="p-1.5 rounded-lg border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border/70 text-slate-300 hover:text-white transition"
            title="Keyboard Shortcuts"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition"
            title="Sign out of Quizmaster Console"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="px-3 lg:px-5 border-t border-broadcast-border/60 bg-broadcast-obsidian/70 flex items-center gap-1 overflow-x-auto">
        {(
          [
            {
              id: 'live' as AdminTab,
              label: 'Live Control',
              icon: Radio,
              badge:
                pendingLifelineCount > 0 ? `${pendingLifelineCount} REQ` : null,
              badgeClass: 'bg-amber-500 text-broadcast-obsidian animate-pulse',
            },
            {
              id: 'questions' as AdminTab,
              label: 'Question Bank',
              icon: BookOpen,
              badge: String(questionCount),
              badgeClass: 'bg-broadcast-panel text-slate-300',
            },
            {
              id: 'settings' as AdminTab,
              label: 'Settings & Backup',
              icon: Settings,
              badge: null,
              badgeClass: '',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                active
                  ? 'border-broadcast-gold text-broadcast-gold-light bg-broadcast-surface/40'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-broadcast-surface/20'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${tab.badgeClass}`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
