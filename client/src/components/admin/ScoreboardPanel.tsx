import { useState } from 'react';
import {
  Check,
  Edit3,
  Flame,
  Lock,
  PhoneCall,
  Play,
  Undo2,
  Unlock,
  UserX,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  MAX_DEVICES_PER_TEAM,
  type AdminGameState,
  type LifelineId,
  type LifelineStatus,
  type Team,
} from '@shared/types';

interface ScoreboardPanelProps {
  state: AdminGameState;
  onUndo: () => void;
  onAdjustScore: (teamId: number, delta: number) => void;
  onToggleLockout: (teamId: number, lockedOut: boolean) => void;
  onUpdateTeam: (payload: {
    teamId: number;
    name?: string;
    zone?: string;
    color?: string;
  }) => void;
  onKickDevice: (teamId: number, deviceId: string) => void;
  onSetLifelineStatus: (
    teamId: number,
    lifelineId: LifelineId,
    status: LifelineStatus
  ) => void;
  onActivateLifeline: (teamId: number, lifelineId: LifelineId) => void;
}

const LIFELINE_STATUSES: LifelineStatus[] = ['available', 'active', 'used'];

export function ScoreboardPanel({
  state,
  onUndo,
  onAdjustScore,
  onToggleLockout,
  onUpdateTeam,
  onKickDevice,
  onSetLifelineStatus,
  onActivateLifeline,
}: ScoreboardPanelProps) {
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editZone, setEditZone] = useState('');
  const [editColor, setEditColor] = useState('#F5B82E');
  const [customDeltas, setCustomDeltas] = useState<Record<number, string>>({});

  function openEdit(team: Team) {
    setEditingTeamId(team.id);
    setEditName(team.name);
    setEditZone(team.zone);
    setEditColor(team.color);
  }

  function saveEdit(teamId: number) {
    onUpdateTeam({
      teamId,
      name: editName.trim() || undefined,
      zone: editZone.trim(),
      color: editColor,
    });
    setEditingTeamId(null);
  }

  function applyCustomDelta(teamId: number, sign: 1 | -1) {
    const raw = customDeltas[teamId] ?? '';
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed === 0) return;
    onAdjustScore(teamId, sign * Math.abs(parsed));
    setCustomDeltas((prev) => ({ ...prev, [teamId]: '' }));
  }

  const totalConnected = state.teams.reduce(
    (sum, t) => sum + t.connectedDevices.filter((d) => d.connected).length,
    0
  );

  return (
    <section className="flex flex-col gap-3 min-w-0">
      {/* Header + Undo Last Action */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 px-3.5 py-3 flex items-center justify-between gap-2 shadow-broadcast-card">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-broadcast-gold-light">
            Scoreboard & Teams (1–6)
          </h2>
          <div className="text-[11px] text-slate-400">
            {totalConnected}/{state.teams.length * MAX_DEVICES_PER_TEAM} devices
            online
          </div>
        </div>

        <button
          type="button"
          onClick={onUndo}
          disabled={state.undoCount === 0}
          className="px-3 py-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-35"
          title="Undo last score, lockout, or lifeline change"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Undo</span>
          <span className="px-1.5 py-0.2 rounded bg-broadcast-obsidian font-mono text-[10px] text-amber-300">
            {state.undoCount}
          </span>
        </button>
      </div>

      {/* Team Cards 1-6 */}
      <div className="space-y-2.5">
        {state.teams.map((team) => {
          const connectedList = team.connectedDevices.filter((d) => d.connected);
          const connectedCount = connectedList.length;
          const isHotSeat = state.hotSeatTeamId === team.id;
          const isActiveBuzz = state.activeBuzzTeamId === team.id;
          const isEditing = editingTeamId === team.id;

          return (
            <div
              key={team.id}
              className={`relative rounded-2xl border bg-broadcast-navy/95 overflow-hidden shadow-broadcast-card transition ${
                isActiveBuzz
                  ? 'border-broadcast-gold shadow-gold-glow'
                  : isHotSeat
                    ? 'border-broadcast-electric/70'
                    : team.lockedOut
                      ? 'border-rose-500/50 bg-rose-950/15'
                      : 'border-broadcast-border'
              }`}
            >
              {/* Left Color Bar */}
              <div
                className="absolute left-0 top-0 bottom-0 w-1.5"
                style={{ backgroundColor: team.color }}
              />

              <div className="pl-4 pr-3 py-3 space-y-2.5">
                {/* Row 1: Team Name, Zone, Badges & Giant Score */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-border text-slate-300">
                        T{team.id}
                      </span>
                      <span className="text-sm font-extrabold text-white truncate">
                        {team.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingTeamId(null) : openEdit(team)
                        }
                        className="p-1 rounded hover:bg-broadcast-panel text-slate-400 hover:text-white transition"
                        title="Edit Team Name, Zone & Color"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {isHotSeat && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-broadcast-gold/20 border border-broadcast-gold/50 text-broadcast-gold-light text-[9px] font-extrabold uppercase">
                          <Flame className="w-2.5 h-2.5" />
                          HOT
                        </span>
                      )}
                      {isActiveBuzz && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[9px] font-extrabold uppercase">
                          <Zap className="w-2.5 h-2.5" />
                          BUZZ
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {team.zone || 'No zone set'}
                    </div>
                  </div>

                  {/* Giant Score Readout */}
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-2xl sm:text-3xl font-black leading-none tabular-nums ${
                        team.score < 0
                          ? 'text-rose-400'
                          : team.score > 0
                            ? 'text-broadcast-gold-light'
                            : 'text-slate-200'
                      }`}
                    >
                      {team.score}
                    </div>
                    <div className="text-[9px] uppercase tracking-widest text-slate-500 mt-0.5">
                      PTS
                    </div>
                  </div>
                </div>

                {/* Inline Edit Popover */}
                {isEditing && (
                  <div className="rounded-xl bg-broadcast-obsidian border border-broadcast-gold/40 p-2.5 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Team Name"
                        className="px-2 py-1 rounded-lg bg-broadcast-surface border border-broadcast-border text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editZone}
                        onChange={(e) => setEditZone(e.target.value)}
                        placeholder="Zone"
                        className="px-2 py-1 rounded-lg bg-broadcast-surface border border-broadcast-border text-xs text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                        <span>Color</span>
                        <input
                          type="color"
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingTeamId(null)}
                          className="px-2 py-1 rounded-lg bg-broadcast-panel text-slate-300 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(team.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-broadcast-obsidian text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Row 2: Live Connection Monitor + Lockout Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-broadcast-obsidian/65 rounded-xl border border-broadcast-border/60 px-2.5 py-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        connectedCount > 0 ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        connectedCount > 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {connectedCount}/{MAX_DEVICES_PER_TEAM}
                    </span>

                    {team.connectedDevices.length === 0 ? (
                      <span className="text-[11px] text-slate-500">
                        No devices
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1">
                        {team.connectedDevices.map((dev) => (
                          <span
                            key={dev.deviceId}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                              dev.connected
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                                : 'bg-slate-700/40 border-slate-600/50 text-slate-400'
                            }`}
                          >
                            <span className="max-w-[78px] truncate">
                              {dev.playerName}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onKickDevice(team.id, dev.deviceId)
                              }
                              className="text-rose-400 hover:text-rose-200"
                              title={`Kick ${dev.playerName}`}
                            >
                              <UserX className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Lockout Toggle */}
                  <button
                    type="button"
                    onClick={() => onToggleLockout(team.id, !team.lockedOut)}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold uppercase inline-flex items-center gap-1 transition shrink-0 ${
                      team.lockedOut
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-broadcast-panel border-broadcast-border text-slate-300 hover:border-slate-400'
                    }`}
                    title={
                      team.lockedOut
                        ? 'Team is locked out from buzzing — click to unlock'
                        : 'Click to lock out team from buzzing'
                    }
                  >
                    {team.lockedOut ? (
                      <>
                        <Lock className="w-3 h-3" /> Locked
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3 h-3" /> Open
                      </>
                    )}
                  </button>
                </div>

                {/* Row 3: Quick Score Adjustments (+10, -5, custom delta) */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAdjustScore(team.id, 10)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/45 border border-emerald-500/45 text-emerald-200 font-mono text-xs font-extrabold transition"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustScore(team.id, -5)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600/25 hover:bg-rose-600/45 border border-rose-500/45 text-rose-200 font-mono text-xs font-extrabold transition"
                  >
                    -5
                  </button>

                  <div className="flex items-center gap-1 ml-auto">
                    <input
                      type="number"
                      min={1}
                      placeholder="Pts"
                      value={customDeltas[team.id] ?? ''}
                      onChange={(e) =>
                        setCustomDeltas((prev) => ({
                          ...prev,
                          [team.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyCustomDelta(team.id, 1);
                        }
                      }}
                      className="w-14 px-2 py-1 rounded-lg bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-white text-center"
                    />
                    <button
                      type="button"
                      onClick={() => applyCustomDelta(team.id, 1)}
                      className="px-2 py-1 rounded-lg bg-broadcast-panel hover:bg-emerald-600/40 border border-broadcast-border text-emerald-300 font-mono text-xs font-bold transition"
                      title="Add custom points"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => applyCustomDelta(team.id, -1)}
                      className="px-2 py-1 rounded-lg bg-broadcast-panel hover:bg-rose-600/40 border border-broadcast-border text-rose-300 font-mono text-xs font-bold transition"
                      title="Subtract custom points"
                    >
                      -
                    </button>
                  </div>
                </div>

                {/* Row 4: 2 Lifelines Controls (Audience Poll & Meet a Friend) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                  {(
                    [
                      {
                        id: 'audience_poll' as LifelineId,
                        label: 'Audience Poll',
                        Icon: Users,
                      },
                      {
                        id: 'meet_a_friend' as LifelineId,
                        label: 'Meet a Friend',
                        Icon: PhoneCall,
                      },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const status = team.lifelines[id];
                    const statusColor =
                      status === 'active'
                        ? 'border-broadcast-gold bg-broadcast-gold/15 text-broadcast-gold-light'
                        : status === 'used'
                          ? 'border-broadcast-border/50 bg-broadcast-obsidian/50 text-slate-500'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200';
                    return (
                      <div
                        key={id}
                        className={`rounded-xl border px-2 py-1.5 flex items-center justify-between gap-1 ${statusColor}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-[10px] font-bold truncate">
                            <Icon className="w-3 h-3 shrink-0" />
                            <span className="truncate">{label}</span>
                          </div>
                          <select
                            value={status}
                            onChange={(e) =>
                              onSetLifelineStatus(
                                team.id,
                                id,
                                e.target.value as LifelineStatus
                              )
                            }
                            aria-label={`${team.name} ${label} status`}
                            className="mt-0.5 w-full bg-broadcast-obsidian/90 border border-broadcast-border/70 rounded px-1 py-0.5 text-[10px] font-semibold text-slate-200 focus:outline-none"
                          >
                            {LIFELINE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st.charAt(0).toUpperCase() + st.slice(1)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => onActivateLifeline(team.id, id)}
                          disabled={status === 'active'}
                          className="shrink-0 p-1.5 rounded-lg bg-broadcast-gold/20 hover:bg-broadcast-gold text-broadcast-gold-light hover:text-broadcast-obsidian border border-broadcast-gold/40 transition disabled:opacity-35"
                          title={`Trigger ${label} for ${team.name}`}
                        >
                          <Play className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
