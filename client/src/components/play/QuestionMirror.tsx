import { CheckCircle2, Film, HelpCircle, Mic, Music } from 'lucide-react';
import type {
  AudiencePollState,
  MediaPlaybackState,
  OptionKey,
  PublicQuestion,
} from '@shared/types';

interface QuestionMirrorProps {
  question: PublicQuestion;
  answerRevealed: boolean;
  mediaPlayback: MediaPlaybackState;
  audiencePoll: AudiencePollState;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export default function QuestionMirror({
  question,
  answerRevealed,
  mediaPlayback,
  audiencePoll,
}: QuestionMirrorProps) {
  const showImage =
    question.media?.type === 'image' && mediaPlayback.visible && question.media.url;
  const showNonImageMediaNotice =
    question.media &&
    question.media.type !== 'image' &&
    mediaPlayback.visible;
  const showPollBars =
    audiencePoll.active && audiencePoll.showChartOnDisplay;

  const hasOptions = Boolean(
    question.options.A ||
      question.options.B ||
      question.options.C ||
      question.options.D
  );
  const questionMalayalam = question.questionMalayalam?.trim();

  return (
    <section
      aria-label="Current Question"
      className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 backdrop-blur-md p-4 shadow-broadcast-card space-y-3"
    >
      {/* Top Meta Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1.5 min-w-0 flex-wrap">
          {question.teamLabel && (
            <span className="px-2 py-0.5 rounded-md bg-broadcast-gold/15 border border-broadcast-gold/35 text-[10px] font-extrabold uppercase tracking-wider text-broadcast-gold-light shrink-0">
              {question.teamLabel}
            </span>
          )}
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-broadcast-electric-light min-w-0">
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[180px] sm:max-w-xs">
              {question.category}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
            +{question.pointsCorrect}
          </span>
          {question.pointsWrong < 0 && (
            <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
              {question.pointsWrong}
            </span>
          )}
        </div>
      </div>

      {/* Question Text (Bilingual English + Malayalam Unicode friendly) */}
      <div className="space-y-1.5">
        <p className="font-malayalam text-base sm:text-lg font-semibold text-white leading-relaxed">
          {question.questionText}
        </p>
        {questionMalayalam && (
          <p className="font-malayalam text-sm sm:text-base font-medium text-broadcast-gold-light/90 leading-relaxed pt-1 border-t border-white/10">
            {questionMalayalam}
          </p>
        )}
      </div>

      {/* Optional Image Preview */}
      {showImage && question.media && (
        <div className="rounded-xl overflow-hidden border border-broadcast-border bg-broadcast-obsidian/80 flex items-center justify-center">
          <img
            src={question.media.url}
            alt={question.media.filename || 'Question visual'}
            className="max-h-48 w-full object-contain"
          />
        </div>
      )}

      {/* Optional Audio / Video Stage Cue Notice */}
      {showNonImageMediaNotice && question.media && (
        <div className="rounded-xl border border-broadcast-electric/30 bg-broadcast-electric/10 px-3 py-2 flex items-center gap-2 text-xs text-broadcast-electric-light">
          {question.media.type === 'audio' ? (
            <Music className="w-4 h-4 shrink-0" />
          ) : (
            <Film className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate">
            Stage {question.media.type === 'audio' ? 'audio clip' : 'video clip'}{' '}
            {mediaPlayback.playing ? 'playing on screen' : 'shown on screen'}
          </span>
        </div>
      )}

      {/* Options A–D or Open-Ended Verbal Question Footer */}
      {hasOptions ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {OPTION_KEYS.map((key) => {
            const text = question.options[key];
            if (!text) return null;

            const malOption = question.optionsMalayalam?.[key]?.trim();
            const showMalOption =
              Boolean(malOption) &&
              malOption!.toLowerCase() !== text.trim().toLowerCase();

            const isCorrect = answerRevealed && question.correctAnswer === key;
            const isDimmed = answerRevealed && !isCorrect;
            const pollPct = showPollBars ? audiencePoll.percentages[key] : null;

            return (
              <div
                key={key}
                className={`relative overflow-hidden rounded-xl border px-3 py-2.5 transition-all duration-200 ${
                  isCorrect
                    ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-[0_0_20px_rgba(16,185,129,0.25)]'
                    : isDimmed
                      ? 'border-broadcast-border/50 bg-broadcast-obsidian/50 text-slate-400 opacity-65'
                      : 'border-broadcast-border/80 bg-broadcast-surface/80 text-slate-100'
                }`}
              >
                {/* Subtle audience poll percentage fill */}
                {pollPct !== null && (
                  <div
                    className="absolute inset-y-0 left-0 bg-broadcast-electric/20 transition-all duration-500 pointer-events-none"
                    style={{ width: `${Math.max(0, Math.min(100, pollPct))}%` }}
                  />
                )}

                <div className="relative flex items-start gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-lg shrink-0 flex items-center justify-center font-mono text-xs font-extrabold border mt-0.5 ${
                      isCorrect
                        ? 'bg-emerald-500 text-broadcast-obsidian border-emerald-300'
                        : 'bg-broadcast-obsidian/80 text-broadcast-gold-light border-broadcast-border'
                    }`}
                  >
                    {key}
                  </span>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="text-sm font-medium leading-snug font-malayalam">
                      {text}
                    </div>
                    {showMalOption && (
                      <div
                        className={`text-xs leading-snug font-malayalam ${
                          isCorrect ? 'text-emerald-100/90' : 'text-slate-300/85'
                        }`}
                      >
                        {malOption}
                      </div>
                    )}
                  </div>

                  {isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  )}
                  {pollPct !== null && !isCorrect && (
                    <span className="font-mono text-xs font-bold text-broadcast-electric-light shrink-0 mt-0.5">
                      {pollPct}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-broadcast-surface border border-broadcast-border text-[11px] font-semibold text-slate-300">
            <Mic className="w-3.5 h-3.5 text-broadcast-gold" />
            Open Verbal Question
          </span>

          {answerRevealed && question.answerText && (
            <div className="w-full rounded-xl border border-emerald-400 bg-emerald-500/20 px-3.5 py-2.5 flex items-center gap-2 text-sm font-bold text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.25)]">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="font-malayalam leading-snug">
                Answer: {question.answerText}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
