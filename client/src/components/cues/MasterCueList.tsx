import { useMemo } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileAudio,
  FileImage,
  FileVideo,
  Filter,
  Lock,
  MessageSquare,
  Mic,
  Printer,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { OptionKey, Question, QuestionBank } from '@shared/types';
import {
  BANK_META,
  getDistinctMalayalamOption,
  hasQuestionOptions,
} from '../admin/adminUtils';

export type BankFilter = 'all' | QuestionBank;

interface MasterCueListProps {
  questions: Question[];
  activeQuestionId: string | null;
  bankFilter: BankFilter;
  onBankFilterChange: (filter: BankFilter) => void;
  avOnly: boolean;
  onAvOnlyChange: (avOnly: boolean) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  showAnswers: boolean;
  onShowAnswersChange: (show: boolean) => void;
  onPrint: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const BANK_ORDER: Record<QuestionBank, number> = {
  round1: 0,
  lifeline: 1,
  buzzer: 2,
  tiebreaker: 3,
};
const BANK_PREFIX: Record<QuestionBank, string> = {
  round1: 'R1-',
  lifeline: 'L',
  buzzer: 'B',
  tiebreaker: 'T',
};

export function MasterCueList({
  questions,
  activeQuestionId,
  bankFilter,
  onBankFilterChange,
  avOnly,
  onAvOnlyChange,
  searchQuery,
  onSearchQueryChange,
  showAnswers,
  onShowAnswersChange,
  onPrint,
}: MasterCueListProps) {
  const counts = useMemo(() => {
    const map: Record<BankFilter, number> = {
      all: questions.length,
      round1: 0,
      lifeline: 0,
      buzzer: 0,
      tiebreaker: 0,
    };
    for (const q of questions) {
      map[q.bank] = (map[q.bank] ?? 0) + 1;
    }
    return map;
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...questions]
      .filter((q) => {
        if (bankFilter !== 'all' && q.bank !== bankFilter) return false;
        if (avOnly && q.cueNotes.trim().length === 0 && !q.media) return false;
        if (query) {
          const haystack = [
            q.category,
            q.teamLabel ?? '',
            q.questionText,
            q.questionMalayalam ?? '',
            q.options.A,
            q.options.B,
            q.options.C,
            q.options.D,
            q.optionsMalayalam?.A ?? '',
            q.optionsMalayalam?.B ?? '',
            q.optionsMalayalam?.C ?? '',
            q.optionsMalayalam?.D ?? '',
            q.answerText ?? '',
            q.cueNotes,
            q.hostNotes,
            q.media?.filename ?? '',
            `${BANK_PREFIX[q.bank]}${q.order}`,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.bank !== b.bank) return BANK_ORDER[a.bank] - BANK_ORDER[b.bank];
        return a.order - b.order;
      });
  }, [questions, bankFilter, avOnly, searchQuery]);

  return (
    <section className="space-y-4">
      {/* Controls Bar (hidden when printing) */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3 shadow-broadcast-card print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Master Question Bank &amp; Audio / Media Cue Sheet
            </h2>
            <p className="text-xs text-slate-400">
              Showing {filteredQuestions.length} of {questions.length} questions
              {!showAnswers && ' • Spoiler-Free AV Operator Mode (Answers Hidden)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Show Answers Toggle */}
            <button
              type="button"
              onClick={() => onShowAnswersChange(!showAnswers)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                showAnswers
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-amber-500/20 border-amber-400/60 text-amber-200'
              }`}
              title="Toggle correct answers visibility (turn OFF for spoiler-free AV operator printouts)"
            >
              {showAnswers ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Show Answers: ON
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Show Answers: OFF (Spoiler-Free)
                </>
              )}
            </button>

            {/* Print / Save PDF */}
            <button
              type="button"
              onClick={onPrint}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light text-broadcast-obsidian text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-110 transition shadow-gold-glow"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Filter Row: 4 Bank Tabs + All + AV Only + Instant Search */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all' as BankFilter, label: 'All Banks', hidden: false },
                { id: 'round1' as BankFilter, label: 'Round 1 (Bomb)', hidden: false },
                { id: 'lifeline' as BankFilter, label: 'Round 2 (Lifeline)', hidden: false },
                { id: 'buzzer' as BankFilter, label: 'Buzzer Round', hidden: false },
                {
                  id: 'tiebreaker' as BankFilter,
                  label: 'Tie-Breaker & Reserve',
                  hidden: true,
                },
              ] as const
            ).map((tab) => {
              const active = bankFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onBankFilterChange(tab.id)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    active
                      ? tab.id === 'all'
                        ? 'bg-broadcast-gold/20 border-broadcast-gold text-broadcast-gold-light'
                        : BANK_META[tab.id].badgeClass
                      : 'bg-broadcast-obsidian/70 border-broadcast-border text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.hidden && <Lock className="w-3 h-3 shrink-0" />}
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    ({counts[tab.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onAvOnlyChange(!avOnly)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
              avOnly
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-broadcast-obsidian/70 border-broadcast-border text-slate-300 hover:border-slate-500'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            AV / Audio Cues Only
          </button>

          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search English / മലയാളം question, options, cue notes..."
              className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-xs text-white placeholder-slate-500 font-malayalam focus:outline-none focus:border-broadcast-gold"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Question Cue Cards */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 py-14 px-6 text-center text-sm text-slate-400 print:bg-white print:border-slate-300 print:text-slate-600">
          No questions match the current bank/search filter.
        </div>
      ) : (
        <div className="space-y-3 print:space-y-3">
          {filteredQuestions.map((q) => {
            const code = `${BANK_PREFIX[q.bank]}${q.order}`;
            const bankMeta = BANK_META[q.bank];
            const isLive = activeQuestionId === q.id;
            const hasCueNotes = q.cueNotes.trim().length > 0;
            const isMcq = hasQuestionOptions(q);

            return (
              <article
                key={q.id}
                className={`cue-print-card rounded-2xl border bg-broadcast-navy/95 p-4 sm:p-5 space-y-3.5 shadow-broadcast-card print:bg-white print:border-slate-400 print:shadow-none print:p-3.5 ${
                  isLive
                    ? 'border-emerald-400/70'
                    : hasCueNotes || q.media
                      ? 'border-amber-500/40'
                      : 'border-broadcast-border'
                }`}
              >
                {/* Card Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-broadcast-obsidian border border-broadcast-gold/45 text-broadcast-gold-light print:bg-slate-900 print:text-white print:border-slate-900">
                      {code}
                    </span>
                    {q.teamLabel && (
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-broadcast-gold/15 border border-broadcast-gold/45 text-broadcast-gold-light print:bg-slate-200 print:text-black print:border-slate-500">
                        {q.teamLabel}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold uppercase ${bankMeta.badgeClass} print:bg-slate-100 print:text-slate-800 print:border-slate-400`}
                    >
                      {bankMeta.hidden && <Lock className="w-3 h-3" />}
                      {bankMeta.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-200 print:text-slate-800">
                      {q.category}
                    </span>
                    {isLive && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-extrabold print:hidden">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        LIVE ON DISPLAY
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-slate-300 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                      Timer: {q.defaultTimerSeconds}s
                    </span>
                    <span className="px-2 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-emerald-300 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                      +{q.pointsCorrect}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-rose-300 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                      {q.pointsWrong}
                    </span>
                  </div>
                </div>

                {/* Bilingual Question Text */}
                <div className="space-y-1">
                  <h3 className="font-malayalam text-base sm:text-lg font-bold text-white leading-snug print:text-black print:text-base">
                    {q.questionText}
                  </h3>
                  {q.questionMalayalam?.trim() && (
                    <p className="font-malayalam text-sm sm:text-base text-broadcast-gold-light/90 leading-snug print:text-slate-800 print:text-sm">
                      {q.questionMalayalam}
                    </p>
                  )}
                </div>

                {/* MCQ Options A-D OR Open-Ended Verbal Answer */}
                {isMcq ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OPTION_KEYS.map((key) => {
                      const isCorrect = showAnswers && q.correctAnswer === key;
                      const mlOption = getDistinctMalayalamOption(q, key);
                      return (
                        <div
                          key={key}
                          className={`rounded-xl border px-3 py-2 flex items-start gap-2.5 ${
                            isCorrect
                              ? 'bg-emerald-500/20 border-emerald-400/75 text-emerald-50 print:bg-emerald-50 print:border-emerald-700 print:text-black'
                              : 'bg-broadcast-obsidian/70 border-broadcast-border/80 text-slate-200 print:bg-white print:border-slate-300 print:text-slate-900'
                          }`}
                        >
                          <span
                            className={`shrink-0 w-6 h-6 rounded-md font-mono text-xs font-black flex items-center justify-center ${
                              isCorrect
                                ? 'bg-emerald-400 text-broadcast-obsidian print:bg-emerald-700 print:text-white'
                                : 'bg-broadcast-panel text-slate-300 print:bg-slate-200 print:text-slate-900'
                            }`}
                          >
                            {key}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-malayalam text-xs sm:text-sm font-semibold leading-snug break-words">
                              {q.options[key] || '—'}
                            </div>
                            {mlOption && (
                              <div className="font-malayalam text-[11px] text-slate-300/90 leading-snug mt-0.5 break-words print:text-slate-700">
                                {mlOption}
                              </div>
                            )}
                            {isCorrect && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 mt-0.5 print:text-emerald-800">
                                <CheckCircle2 className="w-3 h-3" />
                                Correct Answer
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      showAnswers
                        ? 'bg-emerald-500/15 border-emerald-400/65 print:bg-emerald-50 print:border-emerald-700'
                        : 'bg-broadcast-obsidian/70 border-broadcast-border print:bg-slate-50 print:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-broadcast-electric-light print:text-slate-800">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Open-Ended / Verbal Answer
                      </span>
                      {showAnswers && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 print:text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Expected Answer
                        </span>
                      )}
                    </div>
                    {showAnswers ? (
                      <div className="font-malayalam text-sm sm:text-base font-extrabold text-emerald-100 print:text-black">
                        {q.answerText?.trim() || 'Host verifies verbal answer'}
                      </div>
                    ) : (
                      <div className="text-xs italic text-slate-400 print:text-slate-600">
                        Verbal answer hidden (Spoiler-Free AV Operator Mode)
                      </div>
                    )}
                  </div>
                )}

                {/* Audio / AV Requirement & Host Notes */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {/* Prominent Audio / AV Requirement Callout */}
                  <div
                    className={`rounded-xl border p-3 space-y-2 ${
                      hasCueNotes || q.media
                        ? 'border-amber-500/45 bg-amber-500/12 print:bg-amber-50 print:border-amber-600'
                        : 'border-broadcast-border/70 bg-broadcast-obsidian/50 print:bg-slate-50 print:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300 print:text-black">
                        <Sparkles className="w-3.5 h-3.5" />
                        Audio / AV Requirement
                      </div>
                      {q.media && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-electric/40 text-[10px] font-bold uppercase text-broadcast-electric-light print:bg-white print:text-black print:border-slate-400">
                          {q.media.type === 'image' && (
                            <FileImage className="w-3 h-3" />
                          )}
                          {q.media.type === 'audio' && (
                            <FileAudio className="w-3 h-3" />
                          )}
                          {q.media.type === 'video' && (
                            <FileVideo className="w-3 h-3" />
                          )}
                          {q.media.type} clip attached
                        </span>
                      )}
                    </div>

                    <p
                      className={`font-malayalam text-xs whitespace-pre-wrap leading-relaxed ${
                        hasCueNotes
                          ? 'text-amber-50 font-medium print:text-black'
                          : 'text-slate-400 italic print:text-slate-600'
                      }`}
                    >
                      {hasCueNotes
                        ? q.cueNotes
                        : 'Standard studio audio (built-in Web Audio SFX only).'}
                    </p>

                    {/* Attached Uploaded Media Inline Preview */}
                    {q.media && (
                      <div className="pt-1.5 border-t border-amber-500/25 space-y-1.5 print:border-slate-300">
                        <div className="text-[11px] font-mono text-slate-200 truncate print:text-slate-800">
                          Media File: <strong>{q.media.filename}</strong> (
                          {q.media.url})
                        </div>

                        {q.media.type === 'image' && (
                          <img
                            src={q.media.url}
                            alt={q.media.filename}
                            className="max-h-36 rounded-lg border border-broadcast-border object-contain bg-black/50 print:max-h-28"
                          />
                        )}
                        {q.media.type === 'audio' && (
                          <audio
                            src={q.media.url}
                            controls
                            className="w-full h-9 print:hidden"
                          />
                        )}
                        {q.media.type === 'video' && (
                          <video
                            src={q.media.url}
                            controls
                            className="max-h-44 w-full rounded-lg bg-black print:hidden"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Host Notes / Explanation */}
                  <div className="rounded-xl border border-broadcast-border bg-broadcast-surface/65 p-3 space-y-1.5 print:bg-slate-50 print:border-slate-300">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-broadcast-electric-light print:text-black">
                      <Mic className="w-3.5 h-3.5" />
                      Host Notes / Explanation
                    </div>
                    <p
                      className={`font-malayalam text-xs whitespace-pre-wrap leading-relaxed ${
                        q.hostNotes.trim()
                          ? 'text-slate-200 print:text-slate-900'
                          : 'text-slate-500 italic print:text-slate-500'
                      }`}
                    >
                      {q.hostNotes.trim() || 'No host explanation notes.'}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
