import { BarChart3, PhoneCall, Users, Zap } from 'lucide-react';
import type { OptionKey, PublicGameState, Team } from '@shared/types';
import { CircularTimer, LinearTimerBar } from './CountdownTimer';

interface BroadcastOverlaysProps {
  state: PublicGameState;
  remainingMs: number;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

function findTeam(teams: Team[], teamId?: number | null): Team | null {
  if (teamId === undefined || teamId === null) return null;
  return teams.find((t) => t.id === teamId) ?? null;
}

export function BroadcastOverlays({
  state,
  remainingMs,
}: BroadcastOverlaysProps) {
  const isAudiencePoll =
    state.audiencePoll.active ||
    (state.overlay.type === 'lifeline' &&
      state.overlay.lifelineId === 'audience_poll');

  const isMeetFriend =
    !isAudiencePoll &&
    (state.meetFriend.active ||
      (state.overlay.type === 'lifeline' &&
        state.overlay.lifelineId === 'meet_a_friend'));

  const isBuzzOverlay =
    !isAudiencePoll && !isMeetFriend && state.overlay.type === 'buzz';

  // ---------------------------------------------------------------------------
  // 1. LIFELINE OVERLAY: AUDIENCE POLL (30s + Show-of-Hands / Percentage Bars)
  // ---------------------------------------------------------------------------
  if (isAudiencePoll) {
    const team = findTeam(
      state.teams,
      state.audiencePoll.teamId ?? state.overlay.teamId
    );
    const teamColor = team?.color ?? state.overlay.teamColor ?? '#F5B82E';
    const teamName = team?.name ?? state.overlay.teamName ?? 'Hot Seat Team';
    const showChart = state.audiencePoll.showChartOnDisplay;
    const percentages = state.audiencePoll.percentages;
    const maxPct = Math.max(
      percentages.A,
      percentages.B,
      percentages.C,
      percentages.D,
      1
    );
    const activeQ = state.activeQuestion;
    const hasOptions = Boolean(
      activeQ &&
        (activeQ.options.A.trim() ||
          activeQ.options.B.trim() ||
          activeQ.options.C.trim() ||
          activeQ.options.D.trim())
    );
    const malayalamPrompt = activeQ?.questionMalayalam?.trim() ?? '';
    const hasMalayalamPrompt =
      Boolean(malayalamPrompt) &&
      malayalamPrompt !== (activeQ?.questionText.trim() ?? '');

    return (
      <div className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-broadcast-obsidian/95 px-10 pt-14 pb-7 backdrop-blur-xl display-overlay-in select-none">
        {/* Dramatic Atmospheric Wash */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 68% 55% at 50% 15%, ${teamColor}33 0%, rgba(46,139,255,0.14) 48%, transparent 78%)`,
          }}
        />
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-2"
          style={{
            background: `linear-gradient(90deg, transparent, ${teamColor}, #F5B82E, ${teamColor}, transparent)`,
          }}
        />

        {/* Top Header + Requesting Team + 30s Timer */}
        <div className="relative z-10 flex items-center justify-between gap-6">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-broadcast-gold/60 bg-broadcast-gold/15 px-5 py-1.5 text-xs font-extrabold uppercase tracking-[0.28em] text-broadcast-gold-light shadow-[0_0_24px_rgba(245,184,46,0.28)]">
              <Users className="h-4 w-4 text-broadcast-gold" />
              <span>Lifeline Activated • Audience Poll</span>
            </div>

            <div className="mt-3 flex items-center gap-4">
              <span
                className="h-10 w-2 rounded-full shrink-0"
                style={{
                  backgroundColor: teamColor,
                  boxShadow: `0 0 18px ${teamColor}`,
                }}
              />
              <div className="min-w-0">
                <h2 className="truncate font-display text-3xl xl:text-4xl font-extrabold tracking-wide text-white">
                  {teamName}
                </h2>
                {team?.zone && (
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
                    {team.zone}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <CircularTimer
              remainingMs={remainingMs}
              durationSec={state.timer.durationSec || 30}
              running={state.timer.running}
              mode="audience_poll"
              size="md"
              accentColor="#2E8BFF"
              label="POLL"
            />
          </div>
        </div>

        {/* Active Question Prompt */}
        {activeQ && (
          <div className="relative z-10 my-2.5 rounded-2xl border border-white/15 bg-broadcast-navy/90 px-7 py-3.5 shadow-lg">
            <div className="flex items-start gap-3">
              {activeQ.teamLabel && (
                <span className="mt-1 shrink-0 rounded-md border border-broadcast-gold/40 bg-broadcast-gold/15 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-widest text-broadcast-gold-light">
                  {activeQ.teamLabel}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-sans text-xl xl:text-2xl font-bold leading-snug text-white">
                  {activeQ.questionText}
                </p>
                {hasMalayalamPrompt && (
                  <p className="mt-1.5 font-malayalam text-lg xl:text-xl font-semibold leading-relaxed text-broadcast-gold-light/90">
                    {malayalamPrompt}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Centerpiece: Either Animated Vertical Percentage Bars OR Auditorium Show-of-Hands Options */}
        <div className="relative z-10 flex flex-1 min-h-0 flex-col justify-center">
          {showChart ? (
            <div className="flex h-full max-h-[380px] flex-col justify-end rounded-3xl border border-broadcast-gold/30 bg-broadcast-navy/85 px-10 py-5 shadow-broadcast-card">
              <div className="mb-3 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-[0.26em] text-broadcast-gold-light">
                <BarChart3 className="h-4 w-4 text-broadcast-gold" />
                <span>Audience Poll Results</span>
              </div>

              <div className="grid flex-1 grid-cols-4 items-end gap-8 pt-3">
                {OPTION_KEYS.map((key) => {
                  const pct = Math.max(0, Math.min(100, percentages[key] ?? 0));
                  const isLeading = pct > 0 && pct === maxPct;
                  const optionText = activeQ?.options[key]?.trim() ?? '';
                  const optionMl = activeQ?.optionsMalayalam?.[key]?.trim() ?? '';
                  const distinctMl =
                    optionMl &&
                    optionMl.toLowerCase() !== optionText.toLowerCase()
                      ? optionMl
                      : null;

                  return (
                    <div
                      key={key}
                      className="flex h-full flex-col items-center justify-end"
                    >
                      <div
                        className={`mb-2 font-mono text-4xl xl:text-5xl font-extrabold tabular-nums transition-colors duration-500 ${
                          isLeading
                            ? 'text-broadcast-gold-light drop-shadow-[0_0_16px_rgba(245,184,46,0.65)]'
                            : 'text-white'
                        }`}
                      >
                        {pct}%
                      </div>

                      <div className="relative flex w-full max-w-[140px] flex-1 items-end overflow-hidden rounded-t-2xl border border-white/10 bg-slate-900/75 p-1.5">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-700 ease-out ${
                            isLeading
                              ? 'bg-gradient-to-t from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light shadow-[0_0_32px_rgba(245,184,46,0.65)]'
                              : 'bg-gradient-to-t from-blue-900 via-broadcast-electric to-sky-300 shadow-[0_0_24px_rgba(46,139,255,0.45)]'
                          }`}
                          style={{
                            height: `${Math.max(pct > 0 ? 6 : 2, pct)}%`,
                          }}
                        />
                      </div>

                      <div className="mt-3 flex flex-col items-center text-center w-full">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl font-display text-xl font-extrabold ${
                            isLeading
                              ? 'bg-broadcast-gold text-broadcast-obsidian shadow-gold-glow'
                              : 'bg-broadcast-panel text-broadcast-gold-light border border-broadcast-gold/40'
                          }`}
                        >
                          {key}
                        </div>
                        {optionText && (
                          <div className="mt-1.5 line-clamp-1 text-sm font-semibold text-slate-200 leading-tight">
                            {optionText}
                          </div>
                        )}
                        {distinctMl && (
                          <div className="line-clamp-1 font-malayalam text-xs font-medium text-broadcast-gold-light/80 leading-tight">
                            {distinctMl}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : hasOptions ? (
            <div className="space-y-3.5">
              <div className="text-center text-sm font-bold uppercase tracking-[0.28em] text-broadcast-electric-light">
                Raise Your Hands for Option A, B, C, or D
              </div>
              <div className="grid grid-cols-2 gap-4">
                {OPTION_KEYS.map((key) => {
                  const optionText = activeQ?.options[key]?.trim() ?? `Option ${key}`;
                  const optionMl = activeQ?.optionsMalayalam?.[key]?.trim() ?? '';
                  const distinctMl =
                    optionMl &&
                    optionMl.toLowerCase() !== optionText.toLowerCase()
                      ? optionMl
                      : null;

                  return (
                    <div
                      key={key}
                      className="flex items-center gap-4 rounded-2xl border border-broadcast-gold/30 bg-broadcast-panel/90 px-6 py-4 shadow-broadcast-card"
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-broadcast-gold-light via-broadcast-gold to-broadcast-gold-dark font-display text-3xl font-extrabold text-broadcast-obsidian shadow-gold-glow">
                        {key}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-sans text-xl xl:text-2xl font-bold text-white leading-snug">
                          {optionText}
                        </div>
                        {distinctMl && (
                          <div className="mt-0.5 font-malayalam text-base xl:text-lg font-medium text-broadcast-gold-light/85 leading-snug">
                            {distinctMl}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl rounded-3xl border border-broadcast-gold/35 bg-broadcast-navy/85 px-10 py-8 text-center shadow-broadcast-card">
              <div className="text-sm font-extrabold uppercase tracking-[0.28em] text-broadcast-gold-light">
                Open Question • Audience Consultation
              </div>
              <p className="mt-3 font-sans text-2xl xl:text-3xl font-bold text-white">
                Share your answer suggestion with {teamName}!
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. LIFELINE OVERLAY: MEET A FRIEND (Massive 2:00 Countdown)
  // ---------------------------------------------------------------------------
  if (isMeetFriend) {
    const team = findTeam(
      state.teams,
      state.meetFriend.teamId ?? state.overlay.teamId
    );
    const teamColor = team?.color ?? state.overlay.teamColor ?? '#2E8BFF';
    const teamName = team?.name ?? state.overlay.teamName ?? 'Hot Seat Team';

    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-between overflow-hidden bg-broadcast-obsidian/96 px-10 py-8 backdrop-blur-xl display-overlay-in select-none">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 65% 58% at 50% 45%, ${teamColor}36 0%, rgba(245,184,46,0.14) 48%, transparent 78%)`,
          }}
        />
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-2"
          style={{
            background: `linear-gradient(90deg, transparent, ${teamColor}, #F5B82E, ${teamColor}, transparent)`,
          }}
        />

        {/* Eyebrow & Team Banner */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-broadcast-gold/60 bg-broadcast-gold/15 px-6 py-1.5 text-sm font-extrabold uppercase tracking-[0.28em] text-broadcast-gold-light shadow-[0_0_28px_rgba(245,184,46,0.3)]">
            <PhoneCall className="h-4 w-4 text-broadcast-gold" />
            <span>Lifeline Activated • Meet a Friend</span>
          </div>

          <h2 className="mt-4 font-display text-4xl xl:text-5xl font-extrabold tracking-wide text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
            {teamName}
          </h2>
          {team?.zone && (
            <p
              className="mt-1 text-base font-bold uppercase tracking-[0.24em]"
              style={{ color: teamColor }}
            >
              {team.zone}
            </p>
          )}
        </div>

        {/* Massive 2:00 Circular + Digital Countdown */}
        <div className="relative z-10 flex flex-col items-center justify-center my-2">
          <CircularTimer
            remainingMs={remainingMs}
            durationSec={state.timer.durationSec || 120}
            running={state.timer.running}
            mode="meet_a_friend"
            size="xl"
            accentColor={teamColor}
            label={state.timer.running ? 'TIME REMAINING' : 'PAUSED'}
          />
        </div>

        {/* Active Question Reminder */}
        <div className="relative z-10 w-full max-w-5xl">
          {state.activeQuestion ? (
            <div className="rounded-2xl border border-white/15 bg-broadcast-navy/90 px-7 py-4 text-center shadow-lg">
              <div className="mb-1 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.26em] text-broadcast-gold-light/80">
                {state.activeQuestion.teamLabel && (
                  <span className="rounded bg-broadcast-gold/20 px-2 py-0.5 font-mono text-[10px] text-broadcast-gold-light">
                    {state.activeQuestion.teamLabel}
                  </span>
                )}
                <span>Active Question</span>
              </div>
              <p className="font-sans text-xl xl:text-2xl font-bold leading-snug text-slate-100">
                {state.activeQuestion.questionText}
              </p>
              {state.activeQuestion.questionMalayalam &&
                state.activeQuestion.questionMalayalam.trim() !==
                  state.activeQuestion.questionText.trim() && (
                  <p className="mt-1.5 font-malayalam text-base xl:text-lg font-semibold leading-relaxed text-broadcast-gold-light/90">
                    {state.activeQuestion.questionMalayalam}
                  </p>
                )}
            </div>
          ) : (
            <div className="text-center text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">
              2-Minute Friend Consultation
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. TEAM BUZZED OVERLAY (High-Impact Center-Stage Broadcast Takeover)
  // ---------------------------------------------------------------------------
  if (isBuzzOverlay) {
    const activeEntry =
      state.buzzQueue.find((b) => !b.passed) ?? state.buzzQueue[0] ?? null;
    const teamId =
      state.overlay.teamId ?? activeEntry?.teamId ?? state.activeBuzzTeamId;
    const team = findTeam(state.teams, teamId);
    const teamColor =
      team?.color ?? state.overlay.teamColor ?? activeEntry?.teamColor ?? '#2E8BFF';
    const teamName =
      team?.name ?? state.overlay.teamName ?? activeEntry?.teamName ?? 'Team';
    const playerName =
      state.overlay.playerName ?? activeEntry?.playerName ?? '';

    const runnerUps = state.buzzQueue
      .map((entry, idx) => ({ entry, position: idx + 1 }))
      .filter(
        ({ entry }) => !activeEntry || entry.teamId !== activeEntry.teamId
      );
    const showAnswerTimer = state.timer.mode === 'answer';

    return (
      <div
        key={`${teamId ?? 'buzz'}-${state.overlay.timestamp ?? 0}`}
        className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-broadcast-obsidian/88 px-10 backdrop-blur-lg display-overlay-in select-none"
      >
        {/* One-shot Impact Color Flash */}
        <div
          className="display-buzz-flash pointer-events-none absolute inset-0"
          style={{ backgroundColor: teamColor }}
        />

        {/* Sweeping Team-Color Atmospheric Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 70% 58% at 50% 48%, ${teamColor}44 0%, ${teamColor}14 45%, transparent 78%)`,
          }}
        />

        {/* Top & Bottom Illuminated Light Bars */}
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-3"
          style={{
            backgroundColor: teamColor,
            boxShadow: `0 0 42px ${teamColor}`,
          }}
        />
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-3"
          style={{
            backgroundColor: teamColor,
            boxShadow: `0 0 42px ${teamColor}`,
          }}
        />

        {/* Center Stage Impact Card */}
        <div
          className="relative z-10 flex w-full max-w-5xl flex-col items-center rounded-3xl border-2 bg-gradient-to-b from-broadcast-panel/95 via-broadcast-navy/95 to-broadcast-obsidian/95 px-10 py-9 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          style={{
            borderColor: teamColor,
            boxShadow: `0 0 70px ${teamColor}55, 0 24px 80px rgba(0,0,0,0.85)`,
          }}
        >
          {/* Buzz Eyebrow Pill */}
          <div
            className="inline-flex items-center gap-2.5 rounded-full px-6 py-1.5 text-sm font-extrabold uppercase tracking-[0.3em] text-white shadow-lg"
            style={{
              backgroundColor: teamColor,
              boxShadow: `0 0 28px ${teamColor}AA`,
            }}
          >
            <Zap className="h-4 w-4 fill-current" />
            <span>Buzzer Locked In</span>
          </div>

          {/* Giant Headline */}
          <h1
            className="mt-4 font-display font-extrabold uppercase tracking-[0.08em] text-white leading-none"
            style={{
              fontSize: 'clamp(3.25rem, 6.2vw, 5.4rem)',
              textShadow: `0 0 38px ${teamColor}99`,
            }}
          >
            {teamId ? `TEAM ${teamId} BUZZED!` : `${teamName} BUZZED!`}
          </h1>

          {/* Team Name, Zone & Teammate Name */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <span className="text-3xl xl:text-4xl font-extrabold text-broadcast-gold-light">
              {teamName}
            </span>
            {team?.zone && (
              <>
                <span className="text-slate-500 text-2xl">•</span>
                <span className="text-xl xl:text-2xl font-semibold text-slate-300">
                  {team.zone}
                </span>
              </>
            )}
          </div>

          {playerName && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-1 text-base font-semibold text-slate-200">
              <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Buzzed by
              </span>
              <span className="font-bold text-white">{playerName}</span>
            </div>
          )}

          {/* Live Answer Timer Countdown */}
          {showAnswerTimer && (
            <div className="mt-6 flex flex-col items-center gap-3 w-full max-w-md">
              <CircularTimer
                remainingMs={remainingMs}
                durationSec={state.timer.durationSec}
                running={state.timer.running}
                mode="answer"
                size="md"
                accentColor={teamColor}
                label="ANSWER"
              />
              <LinearTimerBar
                remainingMs={remainingMs}
                durationSec={state.timer.durationSec}
                running={state.timer.running}
              />
            </div>
          )}

          {/* Compact Runner-Up Buzz Queue Deltas */}
          {runnerUps.length > 0 && (
            <div className="mt-7 w-full border-t border-white/10 pt-5">
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.26em] text-slate-400">
                Buzz Queue Deltas
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {runnerUps.map(({ entry, position }) => {
                  const deltaSec = (entry.deltaMs / 1000).toFixed(2);
                  return (
                    <div
                      key={`${entry.teamId}-${entry.serverTimeMs}`}
                      className={`flex items-center gap-2.5 rounded-xl border px-4 py-2 ${
                        entry.passed
                          ? 'border-white/5 bg-slate-900/50 opacity-45 line-through'
                          : 'border-white/15 bg-broadcast-obsidian/80'
                      }`}
                    >
                      <span className="font-mono text-sm font-extrabold text-broadcast-gold-light">
                        #{position}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: entry.teamColor }}
                      />
                      <span className="text-sm font-bold text-white">
                        {entry.teamName}
                      </span>
                      <span className="font-mono text-sm font-bold tabular-nums text-broadcast-electric-light">
                        {entry.deltaMs === 0 ? 'FIRST' : `+${deltaSec}s`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
