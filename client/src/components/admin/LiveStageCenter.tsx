import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  Clock,
  FastForward,
  Flame,
  Lock,
  Music,
  Pause,
  PhoneCall,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
  Users,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  LIFELINE_LABELS,
  type AdminGameState,
  type OptionKey,
  type SfxCue,
} from '@shared/types';
import {
  formatBuzzDelta,
  formatClockTime,
  formatTimerDigital,
} from './adminUtils';

interface LiveStageCenterProps {
  state: AdminGameState;
  displayRemainingMs: number;
  suspensePlaying: boolean;
  onApproveLifelineRequest: (requestId: string) => void;
  onDenyLifelineRequest: (requestId: string) => void;
  onDismissFalseStarts: () => void;
  onArmBuzzer: () => void;
  onLockBuzzer: () => void;
  onResetBuzzer: () => void;
  onPassToNextBuzzer: () => void;
  onMarkCorrect: (teamId: number) => void;
  onMarkWrong: (teamId: number) => void;
  onSetHotSeat: (teamId: number | null) => void;
  onUpdateAudiencePoll: (payload: {
    percentages?: { A: number; B: number; C: number; D: number };
    showChartOnDisplay?: boolean;
  }) => void;
  onDismissLifeline: () => void;
  onTimerSet: (durationSec: number) => void;
  onTimerStart: () => void;
  onTimerPause: () => void;
  onTimerReset: () => void;
  onTimerAdd: (deltaSec: number) => void;
  onTriggerSfx: (cue: SfxCue) => void;
}

const TIMER_PRESETS = [10, 15, 30, 45, 60, 120];
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function LiveStageCenter({
  state,
  displayRemainingMs,
  suspensePlaying,
  onApproveLifelineRequest,
  onDenyLifelineRequest,
  onDismissFalseStarts,
  onArmBuzzer,
  onLockBuzzer,
  onResetBuzzer,
  onPassToNextBuzzer,
  onMarkCorrect,
  onMarkWrong,
  onSetHotSeat,
  onUpdateAudiencePoll,
  onDismissLifeline,
  onTimerSet,
  onTimerStart,
  onTimerPause,
  onTimerReset,
  onTimerAdd,
  onTriggerSfx,
}: LiveStageCenterProps) {
  const pendingRequests = state.lifelineRequests.filter(
    (r) => r.status === 'pending'
  );

  // Local mirror for responsive poll slider editing
  const [pollDraft, setPollDraft] = useState(state.audiencePoll.percentages);
  useEffect(() => {
    setPollDraft(state.audiencePoll.percentages);
  }, [
    state.audiencePoll.percentages.A,
    state.audiencePoll.percentages.B,
    state.audiencePoll.percentages.C,
    state.audiencePoll.percentages.D,
  ]);

  const pollTotal = pollDraft.A + pollDraft.B + pollDraft.C + pollDraft.D;

  function handlePollChange(key: OptionKey, rawVal: number) {
    const val = Math.max(0, Math.min(100, Math.round(rawVal || 0)));
    const next = { ...pollDraft, [key]: val };
    setPollDraft(next);
    onUpdateAudiencePoll({ percentages: next });
  }

  function handleNormalizePoll() {
    if (pollTotal <= 0) return;
    const normalized = {
      A: Math.round((pollDraft.A / pollTotal) * 100),
      B: Math.round((pollDraft.B / pollTotal) * 100),
      C: Math.round((pollDraft.C / pollTotal) * 100),
      D: 0,
    };
    normalized.D = Math.max(0, 100 - normalized.A - normalized.B - normalized.C);
    setPollDraft(normalized);
    onUpdateAudiencePoll({ percentages: normalized });
  }

  const targetTeamId = state.activeBuzzTeamId ?? state.hotSeatTeamId;
  const targetTeam =
    state.teams.find((t) => t.id === targetTeamId) ?? null;

  const hasSecondInQueue =
    state.buzzQueue.filter((b) => !b.passed).length > 1 ||
    state.buzzQueue.some((b) => !b.passed);

  const pollTeam = state.teams.find((t) => t.id === state.audiencePoll.teamId);
  const friendTeam = state.teams.find((t) => t.id === state.meetFriend.teamId);

  const timerProgress =
    state.timer.durationSec > 0
      ? Math.max(
          0,
          Math.min(100, (displayRemainingMs / (state.timer.durationSec * 1000)) * 100)
        )
      : 0;
  const timerUrgent = displayRemainingMs > 0 && displayRemainingMs <= 5000;

  return (
    <section className="flex flex-col gap-3 min-w-0">
      {/* 1. Incoming Lifeline Request Alerts (Flashing Gold Cards) */}
      {pendingRequests.length > 0 && (
        <div className="space-y-2">
          {pendingRequests.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl border-2 border-broadcast-gold bg-gradient-to-r from-broadcast-gold/25 via-amber-500/20 to-broadcast-gold/25 p-3.5 shadow-gold-glow animate-pulse"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-broadcast-gold text-broadcast-obsidian flex items-center justify-center shrink-0">
                    {req.lifelineId === 'audience_poll' ? (
                      <Users className="w-5 h-5" />
                    ) : (
                      <PhoneCall className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-broadcast-gold-light">
                      Incoming Lifeline Request
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {req.teamName} •{' '}
                      <span className="text-broadcast-gold-light">
                        {LIFELINE_LABELS[req.lifelineId]}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Requested by {req.playerName} at{' '}
                      {formatClockTime(req.timestamp)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveLifelineRequest(req.id)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-broadcast-obsidian font-extrabold text-xs inline-flex items-center gap-1.5 shadow-md transition"
                  >
                    <Check className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => onDenyLifelineRequest(req.id)}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1 transition"
                  >
                    <X className="w-4 h-4" />
                    Deny
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. False-Start Alerts Strip */}
      {state.falseStartAlerts.length > 0 && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="text-xs text-rose-100 truncate">
              <span className="font-extrabold uppercase tracking-wider text-rose-300 mr-2">
                False Start:
              </span>
              {state.falseStartAlerts
                .slice(-3)
                .map((a) => `${a.teamName} (${a.playerName})`)
                .join(' • ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissFalseStarts}
            className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-[11px] font-bold text-rose-100 transition shrink-0"
          >
            Dismiss ({state.falseStartAlerts.length})
          </button>
        </div>
      )}

      {/* 3. Buzzer Control Panel */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3.5 shadow-broadcast-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-broadcast-electric-light" />
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-200">
              Buzzer Control & Judge
            </h2>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border ${
              state.buzzerStatus === 'armed'
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 animate-pulse'
                : state.buzzerStatus === 'buzzed'
                  ? 'bg-broadcast-gold/25 border-broadcast-gold text-broadcast-gold-light'
                  : 'bg-slate-700/40 border-slate-600 text-slate-300'
            }`}
          >
            {state.buzzerStatus === 'armed'
              ? 'ARMED — LIVE'
              : state.buzzerStatus === 'buzzed'
                ? 'BUZZED IN'
                : 'LOCKED'}
          </span>
        </div>

        {/* Arm / Lock / Reset Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onArmBuzzer}
            className={`py-3 px-3 rounded-xl font-extrabold text-xs uppercase tracking-wider flex flex-col items-center justify-center gap-1 border transition ${
              state.buzzerStatus === 'armed'
                ? 'bg-emerald-500 text-broadcast-obsidian border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.45)]'
                : 'bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 border-emerald-500/50'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Zap className="w-4 h-4" />
              ARM BUZZERS
            </span>
            <kbd className="px-1.5 py-0.2 rounded bg-black/25 font-mono text-[10px]">
              Space
            </kbd>
          </button>

          <button
            type="button"
            onClick={onLockBuzzer}
            className={`py-3 px-3 rounded-xl font-extrabold text-xs uppercase tracking-wider flex flex-col items-center justify-center gap-1 border transition ${
              state.buzzerStatus === 'locked'
                ? 'bg-slate-600 text-white border-slate-400'
                : 'bg-broadcast-panel hover:bg-broadcast-border text-slate-200 border-broadcast-border'
            }`}
          >
            <Lock className="w-4 h-4" />
            LOCK BUZZERS
          </button>

          <button
            type="button"
            onClick={onResetBuzzer}
            className="py-3 px-3 rounded-xl font-extrabold text-xs uppercase tracking-wider flex flex-col items-center justify-center gap-1 border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 transition"
          >
            <RotateCcw className="w-4 h-4" />
            RESET BUZZERS
          </button>
        </div>

        {/* Live Buzz Queue */}
        <div className="rounded-xl border border-broadcast-border/80 bg-broadcast-obsidian/80 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Live Buzz Queue (Server hrtime)</span>
            <span className="font-mono">{state.buzzQueue.length} buzzed</span>
          </div>

          {state.buzzQueue.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-500">
              {state.buzzerStatus === 'armed'
                ? 'Waiting for first team to buzz in...'
                : 'No buzzes recorded. Press Space or Arm Buzzers to open.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {state.buzzQueue.map((entry, idx) => {
                const isActive =
                  !entry.passed && state.activeBuzzTeamId === entry.teamId;
                return (
                  <div
                    key={`${entry.teamId}-${entry.deviceId}`}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition ${
                      isActive
                        ? 'bg-broadcast-gold/15 border-broadcast-gold shadow-sm'
                        : entry.passed
                          ? 'bg-broadcast-surface/30 border-broadcast-border/40 opacity-50 line-through'
                          : 'bg-broadcast-surface/70 border-broadcast-border'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg font-mono text-xs font-black flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-broadcast-gold text-broadcast-obsidian'
                            : 'bg-broadcast-panel text-slate-200'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className="w-2.5 h-6 rounded-full shrink-0"
                        style={{ backgroundColor: entry.teamColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                          <span>{entry.teamName}</span>
                          {isActive && (
                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-broadcast-gold text-broadcast-obsidian">
                              ACTIVE
                            </span>
                          )}
                          {entry.passed && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-rose-500/25 text-rose-300">
                              PASSED
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {entry.playerName}
                        </div>
                      </div>
                    </div>

                    <span className="font-mono text-sm font-extrabold text-broadcast-gold-light shrink-0">
                      {formatBuzzDelta(entry.deltaMs)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Judging Actions: Pass to 2nd Fastest + Correct (C) + Wrong (W) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Scoring Target:{' '}
              {targetTeam ? (
                <strong className="text-white">
                  {targetTeam.name}{' '}
                  <span className="text-broadcast-gold-light">
                    ({state.activeBuzzTeamId ? 'Active Buzzer' : 'Hot Seat'})
                  </span>
                </strong>
              ) : (
                <span className="text-amber-300">Select Hot Seat or wait for buzz</span>
              )}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!hasSecondInQueue}
              onClick={onPassToNextBuzzer}
              className="py-2.5 px-2.5 rounded-xl border border-broadcast-electric/50 bg-broadcast-electric/15 hover:bg-broadcast-electric/25 text-broadcast-electric-light font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-35"
            >
              <FastForward className="w-4 h-4 shrink-0" />
              <span className="truncate">Pass to 2nd</span>
            </button>

            <button
              type="button"
              disabled={!targetTeam}
              onClick={() => targetTeam && onMarkCorrect(targetTeam.id)}
              className="py-2.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-35 shadow-sm"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Correct</span>
              <kbd className="px-1.5 py-0.2 rounded bg-black/30 font-mono text-[10px]">
                C
              </kbd>
            </button>

            <button
              type="button"
              disabled={!targetTeam}
              onClick={() => targetTeam && onMarkWrong(targetTeam.id)}
              className="py-2.5 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-35 shadow-sm"
            >
              <XCircle className="w-4 h-4 shrink-0" />
              <span>Wrong</span>
              <kbd className="px-1.5 py-0.2 rounded bg-black/30 font-mono text-[10px]">
                W
              </kbd>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Hot Seat Selector & Active Lifeline Controls */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3 shadow-broadcast-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-broadcast-gold-light" />
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-200">
              Hot Seat & Active Lifeline
            </h2>
          </div>
          {state.hotSeatTeamId !== null && (
            <button
              type="button"
              onClick={() => onSetHotSeat(null)}
              className="text-[11px] text-slate-400 hover:text-slate-200"
            >
              Clear Hot Seat
            </button>
          )}
        </div>

        {/* 6-Team Hot Seat Selector */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {state.teams.map((team) => {
            const isHot = state.hotSeatTeamId === team.id;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => onSetHotSeat(team.id)}
                className={`px-2 py-2 rounded-xl border text-left transition flex flex-col gap-0.5 ${
                  isHot
                    ? 'bg-broadcast-gold/20 border-broadcast-gold text-white shadow-gold-glow'
                    : 'bg-broadcast-obsidian/70 border-broadcast-border/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="font-mono text-[10px] font-bold text-slate-400">
                    T{team.id}
                  </span>
                </div>
                <span className="text-[11px] font-bold truncate leading-tight">
                  {team.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Audience Poll Panel */}
        {state.audiencePoll.active && (
          <div className="rounded-xl border border-broadcast-gold/60 bg-broadcast-gold/10 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-broadcast-gold-light" />
                <div>
                  <div className="text-xs font-extrabold text-broadcast-gold-light uppercase tracking-wider">
                    Audience Poll Active (30s)
                  </div>
                  <div className="text-xs text-slate-200">
                    Team: <strong>{pollTeam?.name ?? `Team ${state.audiencePoll.teamId}`}</strong>
                  </div>
                </div>
              </div>
              <div className="font-mono text-2xl font-black text-broadcast-gold-light">
                {formatTimerDigital(displayRemainingMs)}
              </div>
            </div>

            {/* Optional A/B/C/D Sliders & Numeric Inputs */}
            <div className="space-y-2 rounded-xl bg-broadcast-obsidian/70 border border-broadcast-border/70 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">
                  Optional Audience Poll % Results
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono font-bold ${
                      pollTotal === 100
                        ? 'text-emerald-400'
                        : pollTotal > 100
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }`}
                  >
                    Sum: {pollTotal}%
                  </span>
                  {pollTotal > 0 && pollTotal !== 100 && (
                    <button
                      type="button"
                      onClick={handleNormalizePoll}
                      className="px-1.5 py-0.5 rounded bg-broadcast-panel hover:bg-broadcast-border text-[10px] font-bold text-slate-200"
                    >
                      Auto-100%
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {OPTION_KEYS.map((key) => (
                  <div
                    key={key}
                    className="flex items-center gap-2 bg-broadcast-surface/60 rounded-lg px-2 py-1.5 border border-broadcast-border/50"
                  >
                    <span className="font-mono text-xs font-black text-broadcast-gold-light w-4">
                      {key}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={pollDraft[key]}
                      onChange={(e) =>
                        handlePollChange(key, Number(e.target.value))
                      }
                      className="flex-1 accent-broadcast-gold h-1.5 cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pollDraft[key]}
                      onChange={(e) =>
                        handlePollChange(key, Number(e.target.value))
                      }
                      className="w-12 px-1.5 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-right text-white"
                    />
                    <span className="text-[10px] text-slate-400">%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateAudiencePoll({
                    showChartOnDisplay: !state.audiencePoll.showChartOnDisplay,
                  })
                }
                className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition ${
                  state.audiencePoll.showChartOnDisplay
                    ? 'bg-broadcast-electric text-white border-broadcast-electric-light shadow-electric-glow'
                    : 'bg-broadcast-panel text-slate-200 border-broadcast-border hover:border-broadcast-electric'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                {state.audiencePoll.showChartOnDisplay
                  ? 'Showing Poll Chart on Big Screen'
                  : 'Show Poll Chart on Big Screen'}
              </button>

              <button
                type="button"
                onClick={onDismissLifeline}
                className="px-3 py-2 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-extrabold transition"
              >
                End Audience Poll (Mark Used)
              </button>
            </div>
          </div>
        )}

        {/* Active Meet a Friend Panel */}
        {state.meetFriend.active && (
          <div className="rounded-xl border border-broadcast-electric/60 bg-broadcast-electric/15 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-broadcast-electric-light" />
                <div>
                  <div className="text-xs font-extrabold text-broadcast-electric-light uppercase tracking-wider">
                    Meet a Friend Active (2:00)
                  </div>
                  <div className="text-xs text-slate-200">
                    Team:{' '}
                    <strong>
                      {friendTeam?.name ?? `Team ${state.meetFriend.teamId}`}
                    </strong>
                  </div>
                </div>
              </div>
              <div className="font-mono text-2xl font-black text-white">
                {formatTimerDigital(displayRemainingMs)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onTimerAdd(15)}
                className="px-3 py-1.5 rounded-lg bg-broadcast-panel hover:bg-broadcast-border border border-broadcast-border text-xs font-bold text-slate-100 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                +15s
              </button>
              <button
                type="button"
                onClick={state.timer.running ? onTimerPause : onTimerStart}
                className="px-3 py-1.5 rounded-lg bg-broadcast-electric hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                {state.timer.running ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Resume
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onDismissLifeline}
                className="ml-auto px-3 py-1.5 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-extrabold transition"
              >
                End Meet a Friend (Mark Used)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Timer Controls */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3 shadow-broadcast-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-broadcast-gold-light" />
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-200">
              {state.timer.label || 'Stage Timer'}
            </h2>
          </div>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-border text-slate-300">
            {state.timer.mode.replace('_', ' ')} • {state.timer.durationSec}s
          </span>
        </div>

        {/* Digital Readout + Progress Bar */}
        <div className="rounded-xl bg-broadcast-obsidian border border-broadcast-border px-4 py-3 space-y-2">
          <div className="flex items-baseline justify-between">
            <div
              className={`font-mono text-4xl sm:text-5xl font-black tracking-wider tabular-nums ${
                timerUrgent
                  ? 'text-rose-400 animate-pulse'
                  : state.timer.running
                    ? 'text-broadcast-gold-light'
                    : 'text-slate-100'
              }`}
            >
              {formatTimerDigital(displayRemainingMs)}
            </div>
            <span
              className={`text-xs font-extrabold uppercase tracking-widest ${
                state.timer.running ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {state.timer.running
                ? 'RUNNING'
                : displayRemainingMs === 0
                  ? 'TIME UP'
                  : 'PAUSED'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-broadcast-surface overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                timerUrgent
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-broadcast-electric to-broadcast-gold'
              }`}
              style={{ width: `${timerProgress}%` }}
            />
          </div>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-6 gap-1.5">
          {TIMER_PRESETS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onTimerSet(sec)}
              className={`py-1.5 rounded-lg border font-mono text-xs font-bold transition ${
                state.timer.durationSec === sec
                  ? 'bg-broadcast-gold/20 border-broadcast-gold/60 text-broadcast-gold-light'
                  : 'bg-broadcast-obsidian/70 border-broadcast-border text-slate-300 hover:bg-broadcast-panel'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>

        {/* Start / Pause-Resume / Reset / +10s */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onTimerStart}
            disabled={state.timer.running}
            className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            Start
          </button>

          <button
            type="button"
            onClick={state.timer.running ? onTimerPause : onTimerStart}
            className="py-2 px-2 rounded-xl bg-broadcast-gold/20 hover:bg-broadcast-gold/30 border border-broadcast-gold/50 text-broadcast-gold-light text-xs font-bold inline-flex items-center justify-center gap-1 transition"
          >
            {state.timer.running ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{state.timer.running ? 'Pause' : 'Resume'}</span>
            <kbd className="px-1 rounded bg-black/30 font-mono text-[10px]">P</kbd>
          </button>

          <button
            type="button"
            onClick={onTimerReset}
            className="py-2 px-2 rounded-xl bg-broadcast-panel hover:bg-broadcast-border border border-broadcast-border text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={() => onTimerAdd(10)}
            className="py-2 px-2 rounded-xl bg-broadcast-electric/20 hover:bg-broadcast-electric/30 border border-broadcast-electric/50 text-broadcast-electric-light text-xs font-bold inline-flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            10s
          </button>
        </div>
      </div>

      {/* 6. Web Audio Soundboard */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-2.5 shadow-broadcast-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-broadcast-electric-light" />
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-200">
              Broadcast Web Audio Soundboard
            </h2>
          </div>
          <span className="text-[10px] text-slate-400">
            Plays on Stage Display + Admin
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onTriggerSfx('buzzer')}
            className="px-2.5 py-2.5 rounded-xl border border-broadcast-electric/45 bg-broadcast-electric/15 hover:bg-broadcast-electric/30 text-broadcast-electric-light text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            Buzzer Ding
          </button>

          <button
            type="button"
            onClick={() => onTriggerSfx('correct')}
            className="px-2.5 py-2.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            Correct Chime
          </button>

          <button
            type="button"
            onClick={() => onTriggerSfx('wrong')}
            className="px-2.5 py-2.5 rounded-xl border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            Wrong Buzzer
          </button>

          <button
            type="button"
            onClick={() => onTriggerSfx('tick')}
            className="px-2.5 py-2.5 rounded-xl border border-slate-500/50 bg-slate-700/30 hover:bg-slate-700/50 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            Countdown Tick
          </button>

          <button
            type="button"
            onClick={() =>
              onTriggerSfx(suspensePlaying ? 'suspense_stop' : 'suspense_start')
            }
            className={`sm:col-span-2 px-2.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              suspensePlaying
                ? 'border-purple-400 bg-purple-600 text-white animate-pulse'
                : 'border-purple-500/45 bg-purple-500/15 hover:bg-purple-500/30 text-purple-200'
            }`}
          >
            {suspensePlaying ? (
              <>
                <Square className="w-3.5 h-3.5 shrink-0" />
                Stop Suspense Loop
              </>
            ) : (
              <>
                <Music className="w-3.5 h-3.5 shrink-0" />
                Start Suspense Loop
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTriggerSfx('lifeline')}
            className="px-2.5 py-2.5 rounded-xl border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Lifeline Whoosh
          </button>

          <button
            type="button"
            onClick={() => onTriggerSfx('fanfare')}
            className="px-2.5 py-2.5 rounded-xl border border-broadcast-gold/60 bg-broadcast-gold/20 hover:bg-broadcast-gold/35 text-broadcast-gold-light text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            Victory Fanfare
          </button>
        </div>
      </div>
    </section>
  );
}
