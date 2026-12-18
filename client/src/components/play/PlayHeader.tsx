import { useState } from 'react';
import {
  LogOut,
  Sun,
  Users,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { MAX_DEVICES_PER_TEAM, type Team } from '@shared/types';
import type { ConnectionStatus } from '../../lib/socket';
import type { WakeLockStatus } from './useWakeLock';

interface PlayHeaderProps {
  team: Team;
  playerName: string;
  connection: ConnectionStatus;
  wakeLock: WakeLockStatus;
  clickSoundEnabled: boolean;
  onToggleClickSound: () => void;
  onConfirmLeave: () => void;
}

export default function PlayHeader({
  team,
  playerName,
  connection,
  wakeLock,
  clickSoundEnabled,
  onToggleClickSound,
  onConfirmLeave,
}: PlayHeaderProps) {
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const connectedCount = team.connectedDevices.filter((d) => d.connected).length;

  const connState = connection.connected
    ? {
        label: 'Synced',
        dotClass: 'bg-emerald-400 animate-pulse',
        textClass: 'text-emerald-300',
        pillClass: 'border-emerald-500/30 bg-emerald-500/10',
      }
    : connection.reconnecting
      ? {
          label: 'Reconnecting',
          dotClass: 'bg-amber-400 animate-pulse',
          textClass: 'text-amber-300',
          pillClass: 'border-amber-500/35 bg-amber-500/15',
        }
      : {
          label: 'Offline',
          dotClass: 'bg-rose-500',
          textClass: 'text-rose-300',
          pillClass: 'border-rose-500/35 bg-rose-500/15',
        };

  return (
    <>
      <header className="sticky top-0 z-30 bg-broadcast-navy/95 backdrop-blur-md border-b border-broadcast-border shadow-lg">
        {/* Vivid Team Color Strip */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${team.color}cc, ${team.color}, ${team.color}cc)`,
          }}
        />

        <div className="max-w-xl mx-auto px-3.5 py-2.5 space-y-2">
          {/* Primary Row: Team Identity & Prominent Tabular Score */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center font-mono font-extrabold text-sm border"
                style={{
                  backgroundColor: `${team.color}22`,
                  borderColor: `${team.color}88`,
                  color: team.color,
                }}
              >
                T{team.id}
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-base sm:text-lg text-white leading-tight truncate font-malayalam">
                  {team.name}
                </h1>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 truncate">
                  <span className="truncate font-malayalam">{playerName}</span>
                  <span className="text-slate-600">•</span>
                  <span className="inline-flex items-center gap-1 text-slate-300 shrink-0">
                    <Users className="w-3 h-3 text-slate-400" />
                    {connectedCount}/{MAX_DEVICES_PER_TEAM}
                  </span>
                </div>
              </div>
            </div>

            {/* Score Readout */}
            <div className="shrink-0 text-right px-3 py-1.5 rounded-xl bg-broadcast-obsidian/85 border border-broadcast-gold/30">
              <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-broadcast-gold-light/80 leading-none">
                Score
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-broadcast-gold-light leading-tight mt-0.5">
                {team.score}
              </div>
            </div>
          </div>

          {/* Utility Row: Connection, Wake Lock, Click Sound Toggle, Discreet Leave */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Connection Pill */}
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${connState.pillClass} ${connState.textClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${connState.dotClass}`} />
                <span>{connState.label}</span>
              </div>

              {/* Screen Wake Lock Indicator */}
              {wakeLock.supported && (
                <div
                  title={
                    wakeLock.active
                      ? 'Screen Wake Lock active — phone stays awake'
                      : 'Wake Lock standby'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-medium ${
                    wakeLock.active
                      ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                      : 'border-slate-700/70 bg-slate-800/50 text-slate-400'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span>{wakeLock.active ? 'Awake' : 'Sleep Auto'}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Local Click Sound Toggle */}
              <button
                type="button"
                onClick={onToggleClickSound}
                aria-pressed={clickSoundEnabled}
                title={
                  clickSoundEnabled
                    ? 'Local tap click sound ON'
                    : 'Local tap click sound OFF'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                  clickSoundEnabled
                    ? 'border-broadcast-border bg-broadcast-surface text-slate-200 hover:border-slate-500'
                    : 'border-slate-800 bg-broadcast-obsidian/60 text-slate-500 hover:text-slate-300'
                }`}
              >
                {clickSoundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-broadcast-gold" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span className="hidden xs:inline">Click</span>
              </button>

              {/* Discreet Switch Team / Leave */}
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-transparent text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 hover:border-broadcast-border transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch / Leave</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Confirmation Dialog */}
      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-broadcast-border bg-broadcast-navy p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="leave-modal-title"
                  className="text-base font-bold text-white"
                >
                  Switch Team or Leave?
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  This will disconnect your phone from{' '}
                  <span className="font-semibold text-white">{team.name}</span>{' '}
                  and return to the team join screen.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-broadcast-surface border border-broadcast-border text-sm font-semibold text-slate-200 hover:bg-broadcast-panel transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveConfirm(false);
                  onConfirmLeave();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-bold text-white transition-colors"
              >
                Leave Team
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
