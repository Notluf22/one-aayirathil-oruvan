import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  FileAudio,
  FileImage,
  FileVideo,
  ListChecks,
  Lock,
  MessageSquare,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdminGameState,
  OptionKey,
  Question,
  QuestionBank,
  QuestionMedia,
} from '@shared/types';
import { BANK_META, hasQuestionOptions } from './adminUtils';

interface QuestionBankTabProps {
  state: AdminGameState;
  adminToken: string;
  onAddQuestion: (payload: Omit<Question, 'id'>) => Promise<boolean>;
  onUpdateQuestion: (payload: Question) => Promise<boolean>;
  onDeleteQuestion: (questionId: string) => void;
  onReorderQuestions: (bank: QuestionBank, orderedIds: string[]) => void;
  onPushQuestion: (questionId: string) => void;
  onNotify: (kind: 'success' | 'error', msg: string) => void;
}

const BANKS: QuestionBank[] = ['round1', 'lifeline', 'buzzer', 'tiebreaker'];
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

interface QuestionFormState {
  id?: string;
  bank: QuestionBank;
  order: number;
  category: string;
  teamLabel: string;
  questionText: string;
  questionMalayalam: string;
  isOpenEnded: boolean;
  options: { A: string; B: string; C: string; D: string };
  optionsMalayalam: { A: string; B: string; C: string; D: string };
  correctAnswer: OptionKey;
  answerText: string;
  cueNotes: string;
  hostNotes: string;
  media?: QuestionMedia;
  pointsCorrect: number;
  pointsWrong: number;
  defaultTimerSeconds: number;
}

function createBlankForm(
  bank: QuestionBank,
  nextOrder: number,
  defaultPointsCorrect: number,
  defaultPointsWrong: number
): QuestionFormState {
  const isBuzzer = bank === 'buzzer';
  return {
    bank,
    order: nextOrder,
    category:
      bank === 'round1'
        ? 'Round 1 — Bomb in the Question'
        : bank === 'lifeline'
          ? 'Lifeline Round'
          : bank === 'buzzer'
            ? 'Buzzer Round — Open-Ended'
            : 'Reserve Bank',
    teamLabel: '',
    questionText: '',
    questionMalayalam: '',
    isOpenEnded: isBuzzer,
    options: { A: '', B: '', C: '', D: '' },
    optionsMalayalam: { A: '', B: '', C: '', D: '' },
    correctAnswer: 'A',
    answerText: '',
    cueNotes: '',
    hostNotes: '',
    media: undefined,
    pointsCorrect: defaultPointsCorrect,
    pointsWrong: bank === 'round1' || bank === 'lifeline' ? 0 : defaultPointsWrong,
    defaultTimerSeconds: bank === 'lifeline' ? 45 : 30,
  };
}

export function QuestionBankTab({
  state,
  adminToken,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
  onPushQuestion,
  onNotify,
}: QuestionBankTabProps) {
  const [selectedBank, setSelectedBank] = useState<QuestionBank>('round1');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const bankQuestions = useMemo(
    () =>
      state.questions
        .filter((q) => q.bank === selectedBank)
        .sort((a, b) => a.order - b.order),
    [state.questions, selectedBank]
  );

  const [form, setForm] = useState<QuestionFormState>(() =>
    createBlankForm(
      'round1',
      1,
      state.settings.defaultPointsCorrect,
      state.settings.defaultPointsWrong
    )
  );

  function startNewQuestion(bank: QuestionBank = selectedBank) {
    const nextOrder =
      state.questions
        .filter((q) => q.bank === bank)
        .reduce((max, q) => Math.max(max, q.order), 0) + 1;
    setForm(
      createBlankForm(
        bank,
        nextOrder,
        state.settings.defaultPointsCorrect,
        state.settings.defaultPointsWrong
      )
    );
  }

  function loadForEdit(q: Question) {
    const openEnded = !hasQuestionOptions(q);
    setForm({
      id: q.id,
      bank: q.bank,
      order: q.order,
      category: q.category,
      teamLabel: q.teamLabel ?? '',
      questionText: q.questionText,
      questionMalayalam: q.questionMalayalam ?? '',
      isOpenEnded: openEnded,
      options: { ...q.options },
      optionsMalayalam: {
        A: q.optionsMalayalam?.A ?? '',
        B: q.optionsMalayalam?.B ?? '',
        C: q.optionsMalayalam?.C ?? '',
        D: q.optionsMalayalam?.D ?? '',
      },
      correctAnswer: q.correctAnswer,
      answerText: q.answerText ?? '',
      cueNotes: q.cueNotes,
      hostNotes: q.hostNotes,
      media: q.media ? { ...q.media } : undefined,
      pointsCorrect: q.pointsCorrect,
      pointsWrong: q.pointsWrong,
      defaultTimerSeconds: q.defaultTimerSeconds,
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= bankQuestions.length) return;
    const ids = bankQuestions.map((q) => q.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    onReorderQuestions(selectedBank, ids);
  }

  async function handleMediaUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'x-admin-token': adminToken,
        },
        body: fd,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        media?: QuestionMedia;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.media) {
        onNotify('error', data.error || 'Media upload failed');
        return;
      }
      setForm((prev) => ({ ...prev, media: data.media }));
      onNotify('success', `Uploaded ${data.media.filename}`);
    } catch {
      onNotify('error', 'Failed to upload media file');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.questionText.trim()) {
      onNotify('error', 'Question text is required.');
      return;
    }

    const hasMlOptions =
      !form.isOpenEnded &&
      Boolean(
        form.optionsMalayalam.A.trim() ||
          form.optionsMalayalam.B.trim() ||
          form.optionsMalayalam.C.trim() ||
          form.optionsMalayalam.D.trim()
      );

    const payloadBase: Omit<Question, 'id'> = {
      bank: form.bank,
      order: form.order,
      category: form.category.trim() || 'General',
      teamLabel: form.teamLabel.trim() || undefined,
      questionText: form.questionText.trim(),
      questionMalayalam: form.questionMalayalam.trim() || undefined,
      options: form.isOpenEnded
        ? { A: '', B: '', C: '', D: '' }
        : {
            A: form.options.A.trim(),
            B: form.options.B.trim(),
            C: form.options.C.trim(),
            D: form.options.D.trim(),
          },
      optionsMalayalam: hasMlOptions
        ? {
            A: form.optionsMalayalam.A.trim(),
            B: form.optionsMalayalam.B.trim(),
            C: form.optionsMalayalam.C.trim(),
            D: form.optionsMalayalam.D.trim(),
          }
        : undefined,
      correctAnswer: form.correctAnswer,
      answerText: form.isOpenEnded
        ? form.answerText.trim() || undefined
        : form.answerText.trim() || undefined,
      cueNotes: form.cueNotes,
      hostNotes: form.hostNotes,
      media: form.media,
      pointsCorrect: Number(form.pointsCorrect),
      pointsWrong: Number(form.pointsWrong),
      defaultTimerSeconds: Number(form.defaultTimerSeconds),
    };

    setSaving(true);
    try {
      let ok = false;
      if (form.id) {
        ok = await onUpdateQuestion({
          ...payloadBase,
          id: form.id,
        });
      } else {
        ok = await onAddQuestion(payloadBase);
      }

      if (ok) {
        setSelectedBank(form.bank);
        if (!form.id) {
          startNewQuestion(form.bank);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-3 lg:p-5 max-w-[1680px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left List (5 cols) */}
      <div className="lg:col-span-5 space-y-3">
        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 space-y-3 shadow-broadcast-card">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Question Banks ({state.questions.length})
              </h2>
              <p className="text-xs text-slate-400">
                Manage Round 1, Lifeline, Buzzer &amp; hidden Tie-Breaker / Reserve
              </p>
            </div>
            <button
              type="button"
              onClick={() => startNewQuestion(selectedBank)}
              className="px-3 py-2 rounded-xl bg-broadcast-gold hover:bg-broadcast-gold-light text-broadcast-obsidian font-extrabold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              New Question
            </button>
          </div>

          {/* 4 Bank Tabs */}
          <div className="grid grid-cols-2 gap-1.5">
            {BANKS.map((bank) => {
              const meta = BANK_META[bank];
              const count = state.questions.filter((q) => q.bank === bank).length;
              const active = selectedBank === bank;
              return (
                <button
                  key={bank}
                  type="button"
                  onClick={() => setSelectedBank(bank)}
                  className={`px-2 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition ${
                    active
                      ? meta.badgeClass
                      : 'bg-broadcast-obsidian/70 border-broadcast-border text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {meta.hidden && <Lock className="w-3 h-3 shrink-0" />}
                  <span className="truncate">{meta.label}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {selectedBank === 'tiebreaker' && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <Lock className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>Hidden Bank:</strong> Tie-Breaker &amp; Reserve questions
                stay hidden from Display &amp; Play until explicitly pushed.
              </span>
            </div>
          )}

          {/* Question List */}
          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {bankQuestions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No questions in {BANK_META[selectedBank].label} yet.
              </div>
            ) : (
              bankQuestions.map((q, idx) => {
                const isEditing = form.id === q.id;
                const isLive = state.activeQuestionFull?.id === q.id;
                const isMcq = hasQuestionOptions(q);
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3 space-y-2 transition ${
                      isEditing
                        ? 'bg-broadcast-panel border-broadcast-gold shadow-gold-glow'
                        : 'bg-broadcast-obsidian/70 border-broadcast-border/80 hover:border-broadcast-border'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-broadcast-surface border border-broadcast-border text-slate-300">
                            #{q.order}
                          </span>
                          {q.teamLabel && (
                            <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-broadcast-gold/15 border border-broadcast-gold/40 text-broadcast-gold-light">
                              {q.teamLabel}
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-broadcast-electric-light truncate">
                            {q.category}
                          </span>
                          <span className="text-[10px] font-mono text-emerald-300">
                            {isMcq
                              ? `Ans: ${q.correctAnswer}`
                              : `Verbal: ${q.answerText ? q.answerText.slice(0, 20) : 'Open'}`}
                          </span>
                          {q.media && (
                            <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-broadcast-electric/15 text-broadcast-electric-light">
                              {q.media.type === 'image' && (
                                <FileImage className="w-3 h-3" />
                              )}
                              {q.media.type === 'audio' && (
                                <FileAudio className="w-3 h-3" />
                              )}
                              {q.media.type === 'video' && (
                                <FileVideo className="w-3 h-3" />
                              )}
                              {q.media.type}
                            </span>
                          )}
                          {isLive && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500 text-broadcast-obsidian">
                              ON STAGE
                            </span>
                          )}
                        </div>
                        <p className="font-malayalam text-sm font-semibold text-white mt-1 line-clamp-2">
                          {q.questionText}
                        </p>
                        {q.questionMalayalam?.trim() && (
                          <p className="font-malayalam text-xs text-slate-400 mt-0.5 line-clamp-1">
                            {q.questionMalayalam}
                          </p>
                        )}
                      </div>

                      {/* Reorder Buttons */}
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          className="p-1 rounded bg-broadcast-surface hover:bg-broadcast-border text-slate-300 disabled:opacity-25"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === bankQuestions.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          className="p-1 rounded bg-broadcast-surface hover:bg-broadcast-border text-slate-300 disabled:opacity-25"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-broadcast-border/50">
                      <span className="font-mono text-[10px] text-slate-400">
                        +{q.pointsCorrect} / {q.pointsWrong} • {q.defaultTimerSeconds}s
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPushQuestion(q.id)}
                          className="px-2 py-1 rounded-lg bg-broadcast-electric/20 hover:bg-broadcast-electric text-broadcast-electric-light hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                        >
                          <Send className="w-3 h-3" /> Push
                        </button>
                        <button
                          type="button"
                          onClick={() => loadForEdit(q)}
                          className="px-2 py-1 rounded-lg bg-broadcast-panel hover:bg-broadcast-border text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 transition"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>

                        {confirmDeleteId === q.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteQuestion(q.id);
                                setConfirmDeleteId(null);
                                if (form.id === q.id) {
                                  startNewQuestion(selectedBank);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="p-1 rounded-lg bg-broadcast-panel text-slate-300"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(q.id)}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 transition"
                            title="Delete Question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Editor Form (7 cols) */}
      <div className="lg:col-span-7">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-5 space-y-4 shadow-broadcast-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-broadcast-border pb-3">
            <div>
              <h2 className="text-base font-extrabold text-white">
                {form.id ? 'Edit Question' : 'Add New Question'}
              </h2>
              <p className="text-xs text-slate-400">
                Supports bilingual English + Malayalam Unicode, MCQ &amp; Open-Ended Buzzer formats
              </p>
            </div>
            {form.id && (
              <button
                type="button"
                onClick={() => startNewQuestion(selectedBank)}
                className="px-3 py-1.5 rounded-xl border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border text-xs font-bold text-slate-200"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Bank, Team Label, Category Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Bank
              </span>
              <select
                value={form.bank}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    bank: e.target.value as QuestionBank,
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-xs text-white"
              >
                <option value="round1">Round 1 (Bomb)</option>
                <option value="lifeline">Round 2 (Lifeline)</option>
                <option value="buzzer">Buzzer Round</option>
                <option value="tiebreaker">Tie-Breaker &amp; Reserve (Hidden)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Team / Slot Label
              </span>
              <input
                type="text"
                value={form.teamLabel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, teamLabel: e.target.value }))
                }
                placeholder="e.g., Mock, Q1, Team 1 • Q1, B1"
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-broadcast-gold-light"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Category
              </span>
              <input
                type="text"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                placeholder="e.g., Round 1, Lifeline Set 1"
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-xs text-white font-malayalam"
              />
            </label>
          </div>

          {/* English & Malayalam Question Text */}
          <div className="grid grid-cols-1 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Question Text (English / Primary) *
              </span>
              <textarea
                rows={2}
                value={form.questionText}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, questionText: e.target.value }))
                }
                placeholder="Enter primary question text..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-sm text-white font-malayalam focus:outline-none focus:border-broadcast-gold"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-broadcast-gold-light/90">
                Question Text — Malayalam Translation (Optional)
              </span>
              <textarea
                rows={2}
                value={form.questionMalayalam}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    questionMalayalam: e.target.value,
                  }))
                }
                placeholder="മലയാളം ചോദ്യം ഇവിടെ നൽകുക (optional)..."
                className="w-full px-3.5 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-sm text-white font-malayalam focus:outline-none focus:border-broadcast-gold"
              />
            </label>
          </div>

          {/* Answer Format Toggle: MCQ Options A-D vs Open-Ended Answer */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Answer Format
              </span>
              <div className="inline-flex rounded-xl border border-broadcast-border bg-broadcast-obsidian p-1 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, isOpenEnded: false }))
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    !form.isOpenEnded
                      ? 'bg-broadcast-gold text-broadcast-obsidian'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  MCQ Options (A–D)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, isOpenEnded: true }))
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    form.isOpenEnded
                      ? 'bg-broadcast-electric text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Open-Ended (Verbal)
                </button>
              </div>
            </div>

            {!form.isOpenEnded ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Click letter A–D to mark the Correct Answer
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Correct: Option {form.correctAnswer}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {OPTION_KEYS.map((key) => {
                    const isCorrect = form.correctAnswer === key;
                    return (
                      <div
                        key={key}
                        className={`rounded-xl border p-2.5 space-y-1.5 transition ${
                          isCorrect
                            ? 'bg-emerald-500/15 border-emerald-400/70'
                            : 'bg-broadcast-obsidian border-broadcast-border'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, correctAnswer: key }))
                            }
                            className={`shrink-0 w-7 h-7 rounded-lg font-mono text-xs font-black transition ${
                              isCorrect
                                ? 'bg-emerald-400 text-broadcast-obsidian'
                                : 'bg-broadcast-panel text-slate-300 hover:bg-broadcast-border'
                            }`}
                            title={`Mark Option ${key} as Correct`}
                          >
                            {key}
                          </button>
                          <input
                            type="text"
                            value={form.options[key]}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                options: { ...prev.options, [key]: e.target.value },
                              }))
                            }
                            placeholder={`Option ${key} (English)`}
                            className="flex-1 bg-transparent text-sm text-white font-malayalam focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={form.optionsMalayalam[key]}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              optionsMalayalam: {
                                ...prev.optionsMalayalam,
                                [key]: e.target.value,
                              },
                            }))
                          }
                          placeholder={`Option ${key} Malayalam (optional)`}
                          className="w-full pl-9 bg-transparent text-xs text-slate-300 placeholder-slate-500 font-malayalam focus:outline-none border-t border-white/5 pt-1"
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <label className="block rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3 space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Open-Ended Answer Text (Hidden from Stage until Revealed)
                </span>
                <textarea
                  rows={2}
                  value={form.answerText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, answerText: e.target.value }))
                  }
                  placeholder="e.g., Abode • Emmaus Course and Stewardship Course"
                  className="w-full px-3 py-2 rounded-lg bg-broadcast-obsidian border border-broadcast-border text-sm text-emerald-100 font-malayalam focus:outline-none focus:border-emerald-400"
                />
              </label>
            )}
          </div>

          {/* Points & Default Timer */}
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Points Correct
              </span>
              <input
                type="number"
                value={form.pointsCorrect}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    pointsCorrect: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-emerald-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Points Wrong
              </span>
              <input
                type="number"
                value={form.pointsWrong}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    pointsWrong: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-rose-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Default Timer (s)
              </span>
              <input
                type="number"
                min={5}
                max={600}
                value={form.defaultTimerSeconds}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultTimerSeconds: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-xs text-broadcast-gold-light"
              />
            </label>
          </div>

          {/* AV Cue Notes & Host Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                AV Cue Notes
              </span>
              <textarea
                rows={2}
                value={form.cueNotes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, cueNotes: e.target.value }))
                }
                placeholder="e.g., Play Jubilee Conference theme song audio clip..."
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-xs text-white font-malayalam"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-broadcast-electric-light">
                Host Explanation Notes
              </span>
              <textarea
                rows={2}
                value={form.hostNotes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, hostNotes: e.target.value }))
                }
                placeholder="Background trivia or host talking points..."
                className="w-full px-3 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-xs text-white font-malayalam"
              />
            </label>
          </div>

          {/* Local Media Upload & Preview */}
          <div className="rounded-xl border border-broadcast-border bg-broadcast-obsidian/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">
                  Attached Media (Local Image / Audio / Video)
                </div>
                <div className="text-[11px] text-slate-400">
                  Stored locally in server media folder (up to 100 MB)
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-xl bg-broadcast-electric/20 hover:bg-broadcast-electric/35 border border-broadcast-electric/50 text-broadcast-electric-light text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Media'}</span>
                <input
                  type="file"
                  accept="image/*,audio/*,video/*"
                  disabled={uploading}
                  onChange={(e) => void handleMediaUpload(e)}
                  className="hidden"
                />
              </label>
            </div>

            {form.media && (
              <div className="rounded-xl border border-broadcast-border bg-broadcast-surface/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-200 truncate">
                    {form.media.filename}{' '}
                    <span className="font-mono text-[10px] uppercase text-broadcast-gold-light">
                      ({form.media.type})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, media: undefined }))
                    }
                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>

                {form.media.type === 'image' && (
                  <img
                    src={form.media.url}
                    alt={form.media.filename}
                    className="max-h-44 rounded-lg border border-broadcast-border object-contain bg-black/50"
                  />
                )}
                {form.media.type === 'audio' && (
                  <audio src={form.media.url} controls className="w-full h-9" />
                )}
                {form.media.type === 'video' && (
                  <video
                    src={form.media.url}
                    controls
                    className="max-h-48 w-full rounded-lg bg-black"
                  />
                )}
              </div>
            )}
          </div>

          {/* Save Button */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light text-broadcast-obsidian font-extrabold text-xs inline-flex items-center gap-2 hover:brightness-110 transition disabled:opacity-50 shadow-gold-glow"
            >
              <Save className="w-4 h-4" />
              {saving
                ? 'Saving...'
                : form.id
                  ? 'Save Question Changes'
                  : 'Add Question to Bank'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
