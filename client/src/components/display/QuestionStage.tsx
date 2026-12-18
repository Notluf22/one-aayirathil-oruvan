import {
  BarChart3,
  CheckCircle2,
  Crown,
  Mic,
  PhoneCall,
  Radio,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  BuzzerStatus,
  MediaPlaybackState,
  OptionKey,
  PublicQuestion,
  RoundMode,
  Team,
  TimerState,
} from '@shared/types';
import { CircularTimer, LinearTimerBar } from './CountdownTimer';
import { SyncedMediaStage } from './SyncedMediaStage';

interface QuestionStageProps {
  roundMode: RoundMode;
  buzzerStatus: BuzzerStatus;
  activeQuestion: PublicQuestion | null;
  answerRevealed: boolean;
  hotSeatTeam: Team | null;
  activeBuzzTeam: Team | null;
  timer: TimerState;
  remainingMs: number;
  mediaPlayback: MediaPlaybackState;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

function getDistinctMalayalamOption(
  question: PublicQuestion,
  key: OptionKey
): string | null {
  const ml = question.optionsMalayalam?.[key]?.trim();
  const en = question.options[key]?.trim() ?? '';
  if (!ml || ml.toLowerCase() === en.toLowerCase()) {
    return null;
  }
  return ml;
}

export function QuestionStage({
  roundMode,
  buzzerStatus,
  activeQuestion,
  answerRevealed,
  hotSeatTeam,
  activeBuzzTeam,
  timer,
  remainingMs,
  mediaPlayback,
}: QuestionStageProps) {
  // Empty slate when no question is currently pushed
  if (!activeQuestion) {
    return (
      <div className="relative flex flex-1 min-h-0 flex-col items-center justify-center px-10 text-center select-none">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              roundMode === 'buzzer'
                ? 'radial-gradient(ellipse 55% 48% at 50% 50%, rgba(46,139,255,0.16), transparent 72%)'
                : 'radial-gradient(ellipse 55% 48% at 50% 50%, rgba(245,184,46,0.15), transparent 72%)',
          }}
        />

        {roundMode === 'lifeline' ? (
          <div className="relative z-10 flex max-w-4xl flex-col items-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-broadcast-gold/45 bg-broadcast-gold/10 px-5 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-broadcast-gold-light">
              <Crown className="h-4 w-4 text-broadcast-gold" />
              <span>Lifeline Round</span>
            </div>

            <h2 className="font-display text-5xl xl:text-6xl font-extrabold tracking-[0.1em] text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
              WAITING FOR QUESTION
            </h2>

            {hotSeatTeam && (
              <div className="mt-8 w-full max-w-xl overflow-hidden rounded-2xl border border-broadcast-gold/50 bg-broadcast-navy/90 shadow-[0_0_48px_rgba(245,184,46,0.2)] backdrop-blur-md">
                <div
                  className="h-2 w-full"
                  style={{
                    backgroundColor: hotSeatTeam.color,
                    boxShadow: `0 0 18px ${hotSeatTeam.color}`,
                  }}
                />
                <div className="px-8 py-6">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.28em] text-broadcast-gold-light">
                    <Crown className="h-4 w-4 text-broadcast-gold" />
                    <span>In the Hot Seat</span>
                  </div>
                  <div className="mt-2 text-3xl xl:text-4xl font-extrabold tracking-wide text-white">
                    {hotSeatTeam.name}
                  </div>
                  <div className="mt-1 text-base font-medium text-slate-300">
                    {hotSeatTeam.zone}
                  </div>

                  <div className="mt-5 flex items-center justify-center gap-4">
                    <div
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                        hotSeatTeam.lifelines.audience_poll === 'available'
                          ? 'border-broadcast-gold/50 bg-broadcast-gold/15 text-broadcast-gold-light'
                          : 'border-white/10 bg-slate-900/70 text-slate-500 line-through'
                      }`}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>Audience Poll</span>
                    </div>
                    <div
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                        hotSeatTeam.lifelines.meet_a_friend === 'available'
                          ? 'border-broadcast-gold/50 bg-broadcast-gold/15 text-broadcast-gold-light'
                          : 'border-white/10 bg-slate-900/70 text-slate-500 line-through'
                      }`}
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>Meet a Friend</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="relative z-10 flex max-w-4xl flex-col items-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-broadcast-electric/55 bg-broadcast-electric/15 px-5 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-broadcast-electric-light">
              <Zap className="h-4 w-4" />
              <span>Buzzer Round</span>
            </div>

            <h2 className="font-display text-5xl xl:text-6xl font-extrabold tracking-[0.1em] text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
              HANDS ON BUZZERS!
            </h2>

            <p className="mt-3 text-lg font-medium tracking-wide text-slate-300">
              Fastest finger wins the floor — stay sharp for the next question
            </p>

            {buzzerStatus === 'armed' ? (
              <div className="mt-7 inline-flex items-center gap-3 rounded-full border border-broadcast-electric bg-broadcast-electric/20 px-7 py-2.5 text-sm font-extrabold uppercase tracking-[0.26em] text-white display-armed-pulse">
                <Radio className="h-4 w-4 text-broadcast-gold-light animate-pulse" />
                <span>Buzzers Armed</span>
              </div>
            ) : (
              <div className="mt-7 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-broadcast-navy/80 px-6 py-2 text-xs font-bold uppercase tracking-[0.24em] text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-broadcast-gold/70" />
                <span>Standby for Question</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const hasVisibleMedia = Boolean(activeQuestion.media && mediaPlayback.visible);
  const hasOptions = Boolean(
    activeQuestion.options.A.trim() ||
      activeQuestion.options.B.trim() ||
      activeQuestion.options.C.trim() ||
      activeQuestion.options.D.trim()
  );

  const malayalamQuestion = activeQuestion.questionMalayalam?.trim() ?? '';
  const hasMalayalamQuestion =
    Boolean(malayalamQuestion) &&
    malayalamQuestion !== activeQuestion.questionText.trim();

  const hasAnyMalayalamOption =
    hasOptions &&
    OPTION_KEYS.some((k) => Boolean(getDistinctMalayalamOption(activeQuestion, k)));

  const qLen = activeQuestion.questionText.length;
  const combinedLen = qLen + (hasMalayalamQuestion ? malayalamQuestion.length : 0);

  // Adaptive auditorium-legible typography sizing so bilingual English + Malayalam + media never clip
  const questionSizeClass = !hasOptions
    ? hasVisibleMedia
      ? 'text-2xl xl:text-3xl leading-snug'
      : combinedLen > 180
        ? 'text-3xl xl:text-4xl leading-snug'
        : 'text-3xl xl:text-[2.75rem] leading-tight'
    : hasVisibleMedia
      ? hasMalayalamQuestion
        ? 'text-lg xl:text-2xl leading-snug'
        : qLen > 140
          ? 'text-xl xl:text-2xl leading-snug'
          : 'text-2xl xl:text-3xl leading-snug'
      : hasMalayalamQuestion
        ? combinedLen > 240
          ? 'text-xl xl:text-[1.6rem] leading-snug'
          : combinedLen > 160
            ? 'text-2xl xl:text-[1.85rem] leading-snug'
            : 'text-2xl xl:text-[2.1rem] leading-snug'
        : qLen > 180
          ? 'text-2xl xl:text-3xl leading-snug'
          : qLen > 100
            ? 'text-3xl xl:text-4xl leading-snug'
            : 'text-3xl xl:text-[2.65rem] leading-tight';

  const malayalamQuestionSizeClass = !hasOptions
    ? hasVisibleMedia
      ? 'text-xl xl:text-2xl leading-relaxed'
      : 'text-2xl xl:text-3xl leading-relaxed'
    : hasVisibleMedia
      ? 'text-base xl:text-xl leading-relaxed'
      : combinedLen > 240
        ? 'text-lg xl:text-[1.35rem] leading-relaxed'
        : 'text-xl xl:text-2xl leading-relaxed';

  const maxOptionLen = Math.max(
    activeQuestion.options.A.length,
    activeQuestion.options.B.length,
    activeQuestion.options.C.length,
    activeQuestion.options.D.length
  );

  const optionSizeClass = hasVisibleMedia
    ? hasAnyMalayalamOption || maxOptionLen > 48
      ? 'text-base xl:text-lg leading-snug'
      : 'text-lg xl:text-xl leading-snug'
    : hasAnyMalayalamOption
      ? maxOptionLen > 52
        ? 'text-lg xl:text-xl leading-snug'
        : 'text-xl xl:text-2xl leading-snug'
      : maxOptionLen > 65
        ? 'text-xl xl:text-2xl leading-snug'
        : 'text-2xl xl:text-[1.65rem] leading-snug';

  const optionMalayalamSizeClass = hasVisibleMedia
    ? 'text-sm xl:text-base leading-snug'
    : maxOptionLen > 52
      ? 'text-sm xl:text-base leading-snug'
      : 'text-base xl:text-lg leading-snug';

  const showQuestionTimer =
    timer.mode === 'question' || timer.mode === 'answer';

  const questionBadgeLabel =
    activeQuestion.teamLabel?.trim() || `Q${activeQuestion.order}`;

  return (
    <div className="relative flex flex-1 min-h-0 flex-col justify-between gap-3 px-8 py-3 overflow-hidden select-none">
      {/* Top Horizontal Progress Bar */}
      <div className="shrink-0">
        <LinearTimerBar
          remainingMs={remainingMs}
          durationSec={timer.durationSec}
          running={timer.running}
        />
      </div>

      {/* Upper Stage: Question Card + Circular Timer + Optional Media + Open-Ended Answer */}
      <div className="flex flex-1 min-h-0 flex-col justify-center gap-3.5">
        <div className="flex items-center gap-5">
          {/* Question Card */}
          <div
            className={`relative flex-1 overflow-hidden rounded-2xl border border-broadcast-gold/30 bg-gradient-to-br from-broadcast-panel/92 via-broadcast-navy/95 to-broadcast-obsidian/95 shadow-broadcast-card backdrop-blur-md ${
              !hasOptions
                ? 'px-9 py-7 text-center'
                : hasVisibleMedia
                  ? 'px-6 py-4'
                  : 'px-7 py-5'
            }`}
          >
            {/* Subtle top gold accent line */}
            <div className="pointer-events-none absolute top-0 left-8 right-8 h-[2px] bg-gradient-to-r from-transparent via-broadcast-gold/70 to-transparent" />

            {/* Inline Status Banner Row */}
            <div
              className={`mb-2.5 flex flex-wrap items-center gap-2 ${
                !hasOptions ? 'justify-center' : 'justify-between'
              }`}
            >
              <div
                className={`flex flex-wrap items-center gap-2.5 ${
                  !hasOptions ? 'justify-center' : ''
                }`}
              >
                <span className="rounded-md border border-broadcast-gold/40 bg-broadcast-gold/15 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-widest text-broadcast-gold-light">
                  {questionBadgeLabel}
                </span>

                {!hasOptions && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-broadcast-electric/55 bg-broadcast-electric/15 px-3.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.22em] text-broadcast-electric-light">
                    <Mic className="h-3.5 w-3.5" />
                    <span>
                      {roundMode === 'buzzer'
                        ? 'Open Buzzer • Verbal Answer'
                        : 'Open Question • Verbal Answer'}
                    </span>
                  </span>
                )}

                {roundMode === 'buzzer' &&
                  buzzerStatus === 'armed' &&
                  !answerRevealed && (
                    <span className="inline-flex items-center gap-2 rounded-full border border-broadcast-electric/80 bg-broadcast-electric/20 px-4 py-0.5 text-xs font-extrabold uppercase tracking-[0.22em] text-white display-armed-pulse">
                      <Radio className="h-3.5 w-3.5 text-broadcast-gold-light animate-pulse" />
                      <span>Buzzers Armed</span>
                    </span>
                  )}

                {roundMode === 'buzzer' &&
                  buzzerStatus === 'buzzed' &&
                  activeBuzzTeam &&
                  !answerRevealed && (
                    <span
                      className="inline-flex items-center gap-2 rounded-full border px-4 py-0.5 text-xs font-extrabold uppercase tracking-[0.18em] text-white"
                      style={{
                        borderColor: activeBuzzTeam.color,
                        backgroundColor: `${activeBuzzTeam.color}33`,
                        boxShadow: `0 0 18px ${activeBuzzTeam.color}55`,
                      }}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>Active Buzz • {activeBuzzTeam.name}</span>
                    </span>
                  )}

                {answerRevealed &&
                  (hasOptions && activeQuestion.correctAnswer ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-emerald-500/20 px-4 py-0.5 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                      <span>
                        Answer Revealed • Option {activeQuestion.correctAnswer}
                      </span>
                    </span>
                  ) : !hasOptions && activeQuestion.answerText ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-emerald-500/20 px-4 py-0.5 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Answer Revealed</span>
                    </span>
                  ) : null)}
              </div>

              {timer.mode === 'answer' && (
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                  Answer Countdown
                </span>
              )}
            </div>

            {/* English Question Text */}
            <h2
              className={`font-sans font-bold tracking-normal text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${questionSizeClass}`}
            >
              {activeQuestion.questionText}
            </h2>

            {/* Malayalam Question Text (Bilingual Display) */}
            {hasMalayalamQuestion && (
              <p
                className={`mt-2.5 border-t border-white/10 pt-2 font-malayalam font-semibold text-broadcast-gold-light/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] ${malayalamQuestionSizeClass}`}
              >
                {malayalamQuestion}
              </p>
            )}
          </div>

          {/* Bold Circular SVG Ring Timer */}
          {showQuestionTimer && (
            <div className="shrink-0 flex flex-col items-center justify-center">
              <CircularTimer
                remainingMs={remainingMs}
                durationSec={timer.durationSec}
                running={timer.running}
                mode={timer.mode}
                size={hasVisibleMedia ? 'sm' : 'md'}
                label={timer.mode === 'answer' ? 'ANSWER' : 'TIME'}
              />
            </div>
          )}
        </div>

        {/* Synced Media Stage (Image / Audio / Video) */}
        {activeQuestion.media && mediaPlayback.visible && (
          <div className="shrink-0">
            <SyncedMediaStage
              media={activeQuestion.media}
              playback={mediaPlayback}
            />
          </div>
        )}

        {/* Open-Ended Verbal Question Reveal Banner (when !hasOptions) */}
        {!hasOptions && (
          <div className="flex flex-col items-center justify-center pt-1">
            {answerRevealed && activeQuestion.answerText ? (
              <div className="w-full max-w-4xl rounded-3xl border-2 border-emerald-400 bg-gradient-to-r from-emerald-950/95 via-emerald-900/85 to-emerald-950/95 px-10 py-6 text-center display-emerald-ring display-overlay-in">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/50 bg-emerald-400/20 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.28em] text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  <span>Correct Answer</span>
                </div>
                <div className="mt-3 font-sans text-3xl xl:text-5xl font-extrabold leading-tight text-emerald-50 drop-shadow-[0_4px_20px_rgba(16,185,129,0.5)]">
                  {activeQuestion.answerText}
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-broadcast-navy/75 px-6 py-2.5 text-sm font-bold uppercase tracking-[0.24em] text-slate-300 backdrop-blur-md">
                <Mic className="h-4 w-4 text-broadcast-gold" />
                <span>
                  {buzzerStatus === 'armed'
                    ? 'Buzz in & answer verbally on stage'
                    : 'Verbal answer — no multiple-choice options'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2x2 Options Grid (A, B, C, D) — Only rendered for MCQ questions */}
      {hasOptions && (
        <div className="grid shrink-0 grid-cols-2 gap-3 pb-1">
          {OPTION_KEYS.map((key) => {
            const isCorrect =
              answerRevealed && activeQuestion.correctAnswer === key;
            const isDimmed =
              answerRevealed &&
              Boolean(activeQuestion.correctAnswer) &&
              activeQuestion.correctAnswer !== key;
            const malayalamOpt = getDistinctMalayalamOption(activeQuestion, key);

            return (
              <div
                key={key}
                className={`relative flex items-center gap-4 overflow-hidden rounded-2xl border px-5 transition-all duration-500 ${
                  hasAnyMalayalamOption || hasVisibleMedia
                    ? 'py-3 xl:py-3.5'
                    : 'py-4'
                } ${
                  isCorrect
                    ? 'border-emerald-400 bg-gradient-to-r from-emerald-950/90 via-emerald-900/75 to-emerald-950/90 scale-[1.015] display-emerald-ring z-10'
                    : isDimmed
                      ? 'border-white/5 bg-broadcast-navy/50 opacity-25 scale-[0.985]'
                      : 'border-broadcast-border/90 bg-gradient-to-r from-broadcast-panel/90 via-broadcast-navy/92 to-broadcast-panel/85 shadow-[0_8px_28px_rgba(0,0,0,0.38)]'
                }`}
              >
                {/* Metallic Gold (or Radiant Emerald) Letter Badge */}
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-2xl font-extrabold shadow-md transition-all duration-500 ${
                    isCorrect
                      ? 'bg-gradient-to-br from-emerald-300 via-emerald-400 to-emerald-600 text-emerald-950 shadow-[0_0_24px_rgba(16,185,129,0.8)]'
                      : 'bg-gradient-to-br from-broadcast-gold-light via-broadcast-gold to-broadcast-gold-dark text-broadcast-obsidian shadow-[0_0_16px_rgba(245,184,46,0.3)]'
                  }`}
                >
                  {key}
                </div>

                {/* Bilingual Option Text */}
                <div className="flex-1 min-w-0">
                  <div
                    className={`font-sans font-semibold tracking-normal transition-colors duration-500 ${optionSizeClass} ${
                      isCorrect ? 'text-emerald-50 font-bold' : 'text-slate-100'
                    }`}
                  >
                    {activeQuestion.options[key]}
                  </div>
                  {malayalamOpt && (
                    <div
                      className={`mt-0.5 font-malayalam font-medium transition-colors duration-500 ${optionMalayalamSizeClass} ${
                        isCorrect
                          ? 'text-emerald-200'
                          : 'text-broadcast-gold-light/85'
                      }`}
                    >
                      {malayalamOpt}
                    </div>
                  )}
                </div>

                {/* Animated Checkmark on Correct Answer Reveal */}
                {isCorrect && (
                  <div className="shrink-0 flex items-center justify-center rounded-full bg-emerald-400/20 p-1.5 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.6)]">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
