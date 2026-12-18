import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileAudio,
  FileImage,
  FileVideo,
  Lock,
  MessageSquare,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  AdminGameState,
  MediaPlaybackState,
  OptionKey,
  Question,
  QuestionBank,
} from '@shared/types';
import {
  BANK_META,
  getDistinctMalayalamOption,
  hasQuestionOptions,
} from './adminUtils';

interface QuestionPanelProps {
  state: AdminGameState;
  onPushQuestion: (questionId: string, armBuzzer?: boolean) => void;
  onRevealAnswer: () => void;
  onClearQuestion: () => void;
  onToggleMirrorOnPlay: (enabled: boolean) => void;
  onMediaControl: (
    payload: Partial<Pick<MediaPlaybackState, 'visible' | 'playing' | 'muted'>> & {
      restart?: boolean;
    }
  ) => void;
}

const BANKS: QuestionBank[] = ['round1', 'lifeline', 'buzzer', 'tiebreaker'];
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function QuestionPanel({
  state,
  onPushQuestion,
  onRevealAnswer,
  onClearQuestion,
  onToggleMirrorOnPlay,
  onMediaControl,
}: QuestionPanelProps) {
  const [selectedBank, setSelectedBank] = useState<QuestionBank>('round1');
  const [previewQuestionId, setPreviewQuestionId] = useState<string | null>(null);

  const bankQuestions = useMemo(() => {
    return state.questions
      .filter((q) => q.bank === selectedBank)
      .sort((a, b) => a.order - b.order);
  }, [state.questions, selectedBank]);

  const countsByBank = useMemo(() => {
    const counts: Record<QuestionBank, number> = {
      round1: 0,
      lifeline: 0,
      buzzer: 0,
      tiebreaker: 0,
    };
    for (const q of state.questions) {
      counts[q.bank] = (counts[q.bank] ?? 0) + 1;
    }
    return counts;
  }, [state.questions]);

  const activeQ = state.activeQuestionFull;
  const previewQ: Question | null = useMemo(() => {
    if (previewQuestionId) {
      const found = state.questions.find((q) => q.id === previewQuestionId);
      if (found) return found;
    }
    return bankQuestions[0] ?? null;
  }, [previewQuestionId, state.questions, bankQuestions]);

  // Show Active Live Question when present, otherwise show selected preview question
  const displayedQ = activeQ ?? previewQ;
  const isLive = Boolean(activeQ && displayedQ && activeQ.id === displayedQ.id);
  const displayedHasOptions = displayedQ ? hasQuestionOptions(displayedQ) : false;

  function renderMediaIcon(type?: 'image' | 'audio' | 'video') {
    if (type === 'image') return <FileImage className="w-3.5 h-3.5 text-sky-400" />;
    if (type === 'audio') return <FileAudio className="w-3.5 h-3.5 text-amber-400" />;
    if (type === 'video') return <FileVideo className="w-3.5 h-3.5 text-purple-400" />;
    return null;
  }

  return (
    <section className="flex flex-col gap-3 min-w-0">
      {/* Bank Selector Header */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 p-3 space-y-2.5 shadow-broadcast-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-broadcast-gold-light">
            Question Deck & Stage Cue
          </h2>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 cursor-pointer select-none">
            <Smartphone className="w-3.5 h-3.5 text-broadcast-electric-light" />
            <span>Mirror on /play</span>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.showQuestionOnPlay}
              onClick={() => onToggleMirrorOnPlay(!state.settings.showQuestionOnPlay)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                state.settings.showQuestionOnPlay
                  ? 'bg-broadcast-electric'
                  : 'bg-broadcast-border'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                  state.settings.showQuestionOnPlay ? 'translate-x-4' : 'translate-x-1'
                }`}
              />
            </button>
          </label>
        </div>

        {/* 4 Bank Pills */}
        <div className="grid grid-cols-2 gap-1.5">
          {BANKS.map((bank) => {
            const meta = BANK_META[bank];
            const active = selectedBank === bank;
            return (
              <button
                key={bank}
                type="button"
                onClick={() => {
                  setSelectedBank(bank);
                  setPreviewQuestionId(null);
                }}
                className={`px-2 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition ${
                  active
                    ? meta.badgeClass
                    : 'bg-broadcast-obsidian/70 border-broadcast-border/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {meta.hidden && <Lock className="w-3 h-3 shrink-0" />}
                <span className="truncate">{meta.label}</span>
                <span className="opacity-70 font-mono text-[10px]">
                  ({countsByBank[bank]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active / Preview Question Card */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3.5 shadow-broadcast-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-extrabold tracking-wider">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                ON STAGE DISPLAY
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-700/50 border border-slate-600 text-slate-300 text-[11px] font-bold">
                PREVIEW (NOT ON SCREEN)
              </span>
            )}
            {isLive && state.answerRevealed && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-broadcast-gold/20 border border-broadcast-gold/50 text-broadcast-gold-light text-[10px] font-extrabold">
                ANSWER REVEALED
              </span>
            )}
          </div>

          {displayedQ && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
              <span className="px-1.5 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-emerald-300">
                +{displayedQ.pointsCorrect}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-rose-300">
                {displayedQ.pointsWrong}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-slate-300">
                {displayedQ.defaultTimerSeconds}s
              </span>
            </div>
          )}
        </div>

        {displayedQ ? (
          <>
            {/* Question Header & Bilingual Text */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-400">
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                    BANK_META[displayedQ.bank].badgeClass
                  }`}
                >
                  {BANK_META[displayedQ.bank].shortLabel} #{displayedQ.order}
                </span>
                {displayedQ.teamLabel && (
                  <span className="px-2 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-gold/40 text-broadcast-gold-light font-mono text-[10px] font-extrabold">
                    {displayedQ.teamLabel}
                  </span>
                )}
                <span className="font-semibold text-slate-300 truncate">
                  {displayedQ.category}
                </span>
              </div>
              <p className="font-malayalam text-base font-bold text-white leading-snug">
                {displayedQ.questionText}
              </p>
              {displayedQ.questionMalayalam?.trim() && (
                <p className="font-malayalam text-sm text-broadcast-gold-light/90 leading-snug pt-0.5">
                  {displayedQ.questionMalayalam}
                </p>
              )}
            </div>

            {/* MCQ Options A-D OR Open-Ended Verbal Answer */}
            {displayedHasOptions ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OPTION_KEYS.map((key) => {
                  const isCorrect = displayedQ.correctAnswer === key;
                  const mlOption = getDistinctMalayalamOption(displayedQ, key);
                  return (
                    <div
                      key={key}
                      className={`rounded-xl border px-3 py-2 flex items-start gap-2 transition ${
                        isCorrect
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-50 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                          : 'bg-broadcast-obsidian/70 border-broadcast-border/80 text-slate-200'
                      }`}
                    >
                      <span
                        className={`shrink-0 w-6 h-6 rounded-lg flex items-center justify-center font-mono text-xs font-extrabold ${
                          isCorrect
                            ? 'bg-emerald-400 text-broadcast-obsidian'
                            : 'bg-broadcast-panel text-slate-300'
                        }`}
                      >
                        {key}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-malayalam text-xs sm:text-sm font-semibold leading-snug break-words">
                          {displayedQ.options[key] || '—'}
                        </div>
                        {mlOption && (
                          <div className="font-malayalam text-[11px] text-slate-300/90 leading-snug mt-0.5 break-words">
                            {mlOption}
                          </div>
                        )}
                        {isCorrect && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 mt-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            Correct Answer (Admin Only)
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-400/60 bg-emerald-500/15 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-broadcast-electric-light">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Open-Ended / Verbal Answer
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    Admin Only
                  </span>
                </div>
                <div className="font-malayalam text-sm font-extrabold text-emerald-100">
                  {displayedQ.answerText?.trim() || 'Host verifies verbal answer'}
                </div>
              </div>
            )}

            {/* Media Playback Controls (when attached media exists) */}
            {displayedQ.media && (
              <div className="rounded-xl border border-broadcast-electric/40 bg-broadcast-electric/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderMediaIcon(displayedQ.media.type)}
                    <span className="text-xs font-bold text-white truncate">
                      {displayedQ.media.filename}
                    </span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-broadcast-obsidian/80 text-broadcast-electric-light font-mono">
                      {displayedQ.media.type}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-slate-300">
                    {isLive
                      ? state.mediaPlayback.visible
                        ? 'Visible on Display'
                        : 'Hidden'
                      : 'Push to control'}
                  </span>
                </div>

                {displayedQ.media.type === 'image' && (
                  <img
                    src={displayedQ.media.url}
                    alt={displayedQ.media.filename}
                    className="max-h-28 rounded-lg border border-broadcast-border object-contain bg-black/50 mx-auto"
                  />
                )}

                {isLive && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onMediaControl({ visible: !state.mediaPlayback.visible })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 border transition ${
                        state.mediaPlayback.visible
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-broadcast-panel border-broadcast-border text-slate-300'
                      }`}
                    >
                      {state.mediaPlayback.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                      {state.mediaPlayback.visible ? 'Hide' : 'Show'}
                    </button>

                    {(displayedQ.media.type === 'audio' ||
                      displayedQ.media.type === 'video') && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onMediaControl({ playing: true, visible: true })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 border transition ${
                            state.mediaPlayback.playing
                              ? 'bg-broadcast-electric border-broadcast-electric-light text-white'
                              : 'bg-broadcast-panel border-broadcast-border text-slate-200 hover:bg-broadcast-border'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          Play
                        </button>
                        <button
                          type="button"
                          onClick={() => onMediaControl({ playing: false })}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border text-slate-200 transition"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </button>
                        <button
                          type="button"
                          onClick={() => onMediaControl({ restart: true })}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border text-slate-200 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restart
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onMediaControl({ muted: !state.mediaPlayback.muted })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 border transition ${
                            state.mediaPlayback.muted
                              ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                              : 'bg-broadcast-panel border-broadcast-border text-slate-200'
                          }`}
                        >
                          {state.mediaPlayback.muted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          {state.mediaPlayback.muted ? 'Muted' : 'Mute'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* AV Cue Notes & Host Explanation */}
            <div className="grid grid-cols-1 gap-2">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles className="w-3 h-3" />
                  AV Cue Notes
                </div>
                <p className="font-malayalam text-xs text-amber-100/90 mt-0.5 whitespace-pre-wrap">
                  {displayedQ.cueNotes || 'No AV cue notes for this question.'}
                </p>
              </div>
              <div className="rounded-xl border border-broadcast-border bg-broadcast-surface/70 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-broadcast-electric-light">
                  <Mic className="w-3 h-3" />
                  Host Notes / Explanation
                </div>
                <p className="font-malayalam text-xs text-slate-300 mt-0.5 whitespace-pre-wrap">
                  {displayedQ.hostNotes || 'No host explanation added.'}
                </p>
              </div>
            </div>

            {/* One-Click Stage Display Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {!isLive ? (
                <button
                  type="button"
                  onClick={() => onPushQuestion(displayedQ.id, false)}
                  className="col-span-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-broadcast-electric to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 hover:brightness-110 transition shadow-electric-glow"
                >
                  <Send className="w-4 h-4" />
                  Push Question to Display
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRevealAnswer}
                    disabled={state.answerRevealed}
                    className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Reveal Answer
                    <kbd className="ml-1 px-1.5 py-0.5 rounded bg-black/30 font-mono text-[10px]">
                      Enter
                    </kbd>
                  </button>
                  <button
                    type="button"
                    onClick={onClearQuestion}
                    className="py-2.5 px-3 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear Display
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">
            No questions in this bank yet. Add questions in the Question Bank tab.
          </div>
        )}
      </div>

      {/* Compact Scrollable Question Queue */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 p-3 flex flex-col gap-2 shadow-broadcast-card">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-slate-400">
            {BANK_META[selectedBank].label} Queue ({bankQuestions.length})
          </h3>
          {activeQ && (
            <button
              type="button"
              onClick={onClearQuestion}
              className="text-[11px] font-semibold text-rose-300 hover:text-rose-200"
            >
              Clear Screen
            </button>
          )}
        </div>

        <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
          {bankQuestions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Empty bank
            </div>
          ) : (
            bankQuestions.map((q) => {
              const isCurrentLive = activeQ?.id === q.id;
              const isSelected = !activeQ && previewQ?.id === q.id;
              return (
                <div
                  key={q.id}
                  onClick={() => setPreviewQuestionId(q.id)}
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-2 cursor-pointer transition ${
                    isCurrentLive
                      ? 'bg-emerald-500/15 border-emerald-400/60'
                      : isSelected
                        ? 'bg-broadcast-panel border-broadcast-gold/60'
                        : 'bg-broadcast-obsidian/60 border-broadcast-border/60 hover:border-broadcast-border'
                  }`}
                >
                  <span className="shrink-0 w-6 h-6 rounded-md bg-broadcast-surface border border-broadcast-border font-mono text-[11px] font-bold text-slate-300 flex items-center justify-center">
                    {q.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {q.teamLabel && (
                        <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-broadcast-surface border border-broadcast-gold/35 text-broadcast-gold-light">
                          {q.teamLabel}
                        </span>
                      )}
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                        {q.category}
                      </span>
                      {q.media && renderMediaIcon(q.media.type)}
                      {isCurrentLive && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-500 text-broadcast-obsidian">
                          LIVE
                        </span>
                      )}
                    </div>
                    <div className="font-malayalam text-xs text-slate-100 truncate">
                      {q.questionText}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPushQuestion(q.id, false);
                      }}
                      className="px-2 py-1 rounded-lg bg-broadcast-electric/20 hover:bg-broadcast-electric text-broadcast-electric-light hover:text-white border border-broadcast-electric/40 text-[11px] font-bold transition"
                      title="Push question to Stage Display"
                    >
                      Push
                    </button>
                    {(selectedBank === 'buzzer' ||
                      selectedBank === 'tiebreaker') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPushQuestion(q.id, true);
                        }}
                        className="p-1.5 rounded-lg bg-broadcast-gold/20 hover:bg-broadcast-gold text-broadcast-gold-light hover:text-broadcast-obsidian border border-broadcast-gold/40 transition"
                        title="Push & Arm Buzzers immediately"
                      >
                        <Zap className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
