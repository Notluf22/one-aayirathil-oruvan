import { useEffect, useState } from 'react';
import type { Bank, Question } from '../../../shared/types';
import { BANKS, BANK_LABELS, OPTION_KEYS, SFX_CUES } from '../../../shared/types';
import { useFullState } from '../lib/socket';
import { playSfx, setSoundOverrides, unlockAudio } from '../lib/sfx';
import { LoginGate, useStaffLogin } from './AdminPage';

const SFX = SFX_CUES;

export default function CuesPage() {
  const { secret, login, error } = useStaffLogin('host');
  const s = useFullState();
  const [answers, setAnswers] = useState(true);
  const [banks, setBanks] = useState<Bank[]>(['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer']);
  const [slides, setSlides] = useState(true);
  useEffect(() => setSoundOverrides(s?.settings.sounds), [s?.settings.sounds]);
  if (!secret) return <LoginGate title="CUE SHEET" onLogin={login} error={error} />;
  if (!s) return <div className="p-6 text-slate-400">Loading…</div>;
  return (
    <div className="min-h-screen bg-ink-900 p-6 text-slate-100 print:bg-white print:p-0 print:text-black">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-4 font-display text-2xl font-bold text-gold">Master Cue Sheet</h1>
        {BANKS.map((b) => (
          <label key={b} className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={banks.includes(b)} onChange={(e) => setBanks(e.target.checked ? [...banks, b] : banks.filter((x) => x !== b))} />
            {BANK_LABELS[b]}
          </label>
        ))}
        <label className="ml-4 flex items-center gap-1 text-sm">
          <input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} /> Show answers
        </label>
        <div className="ml-4 flex overflow-hidden rounded-lg border border-ink-500">
          <button className={`px-3 py-1 text-sm ${slides ? 'bg-stage text-white' : ''}`} onClick={() => setSlides(true)}>
            Slides
          </button>
          <button className={`px-3 py-1 text-sm ${!slides ? 'bg-stage text-white' : ''}`} onClick={() => setSlides(false)}>
            List
          </button>
        </div>
        <button className="btn-primary ml-auto" onClick={() => window.print()}>
          🖨 Print / PDF
        </button>
      </div>
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <span className="text-xs uppercase tracking-widest text-slate-400">Test sounds:</span>
        {SFX.map((c) => (
          <button key={c} className="btn-ghost py-1 text-xs" onClick={() => (unlockAudio(), playSfx(c))}>
            ▶ {c}
          </button>
        ))}
      </div>
      {slides ? (
        <SlideDeck qs={BANKS.filter((b) => banks.includes(b)).flatMap((b) => s.questions.filter((q) => q.bank === b).sort((x, y) => x.order - y.order))} answers={answers} liveId={s.currentQuestionId} />
      ) : (
      <>
      <Checklist />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {(['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer'] as Bank[]).map((b) => {
          const qs = s.questions.filter((q) => q.bank === b);
          return (
            <div key={b} className="rounded-lg border border-ink-600 p-3 print:border-gray-300">
              <div className="text-xs uppercase tracking-widest text-slate-400 print:text-gray-600">{BANK_LABELS[b]}</div>
              <div className="tabular text-2xl font-bold text-gold print:text-black">{qs.length}</div>
              <div className="text-xs text-slate-400 print:text-gray-600">{qs.filter((q) => q.media).length} with media</div>
            </div>
          );
        })}
      </div>
      {banks.map((b) => {
        const qs = s.questions.filter((q) => q.bank === b).sort((x, y) => x.order - y.order);
        if (!qs.length) return null;
        return (
          <section key={b} className="mb-8 break-inside-avoid-page">
            <h2 className="mb-2 border-b border-gold/40 pb-1 font-display text-xl font-bold text-gold print:text-black">
              {BANK_LABELS[b]} ({qs.length})
            </h2>
            {qs.map((q, i) => (
              <div key={q.id} className="mb-3 break-inside-avoid rounded-lg border border-ink-600 p-3 print:border-gray-300">
                <div className="text-xs text-slate-400 print:text-gray-600">
                  {i + 1}. {q.label} {q.timerSec ? `· ${q.timerSec}s` : ''}
                </div>
                <div className="font-semibold">{q.text}</div>
                {q.textMl && <div className="ml text-sm text-slate-300 print:text-gray-700">{q.textMl}</div>}
                {q.options && (
                  <div className="mt-1 grid grid-cols-2 gap-x-4 text-sm">
                    {OPTION_KEYS.map((k) => (
                      <div key={k} className={answers && q.answer === k ? 'font-bold text-emerald-400 print:text-black print:underline' : ''}>
                        {k}. {q.options![k]}
                      </div>
                    ))}
                  </div>
                )}
                {answers && q.answerText && <div className="mt-1 text-sm text-emerald-400 print:text-black">Answer: {q.answerText}</div>}
                {q.hostNotes && <div className="mt-1 text-xs text-stage-light print:text-gray-700">🎤 {q.hostNotes}</div>}
                {q.cueNotes && <div className="mt-1 text-xs text-gold print:text-gray-700">🎬 {q.cueNotes}</div>}
              </div>
            ))}
          </section>
        );
      })}
      </>
      )}
    </div>
  );
}

const CHECKLIST = [
  'Wi-Fi router on; laptop and finalist phones connected',
  'Server running (npm start); JSON backup exported to USB',
  'Projector shows /display fullscreen; clicked once to enable sound',
  'Sound desk: laptop audio patched, test boom / buzz / correct / fanfare',
  'Host tablet logged in on /host',
  'Floor marked with A / B / C / D standing zones; no chairs in the auditorium',
  'Paper + pens ready for the final tie-breaker',
  'Media questions tested (images, audio, video play on the projector)',
  'Each team tested phone login with their team PIN and buzzer',
  'Roving mic ready for Meet a Friend; stage team briefed on 1:30 limit',
];

function Checklist() {
  const [done, setDone] = useState<boolean[]>(() => JSON.parse(localStorage.getItem('one-checklist') ?? '[]'));
  useEffect(() => localStorage.setItem('one-checklist', JSON.stringify(done)), [done]);
  return (
    <div className="mb-6 rounded-lg border border-ink-600 p-4 print:border-gray-300">
      <h2 className="mb-2 font-display text-lg font-bold text-gold print:text-black">Pre-show AV checklist</h2>
      <div className="grid gap-1 md:grid-cols-2">
        {CHECKLIST.map((item, i) => (
          <label key={i} className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={!!done[i]} onChange={(e) => setDone((d) => Object.assign([...d], { [i]: e.target.checked }))} className="mt-1" />
            <span className={done[i] ? 'text-slate-500 line-through' : ''}>{item}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function SlideDeck({ qs, answers, liveId }: { qs: Question[]; answers: boolean; liveId: string | null }) {
  const [i, setI] = useState(0);
  const [follow, setFollow] = useState(true);
  const idx = Math.min(i, Math.max(0, qs.length - 1));
  useEffect(() => {
    if (!follow || !liveId) return;
    const n = qs.findIndex((q) => q.id === liveId);
    if (n >= 0) setI(n);
  }, [follow, liveId, qs]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') setI((x) => Math.min(qs.length - 1, x + 1));
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [qs.length]);
  if (!qs.length) return <div className="text-slate-500">No questions selected.</div>;
  return (
    <>
      <div className="no-print mb-3 flex items-center gap-3">
        <button className="btn-ghost" onClick={() => setI(Math.max(0, idx - 1))}>
          ◀ Prev
        </button>
        <div className="tabular text-sm text-slate-400">
          {idx + 1} / {qs.length}
        </div>
        <button className="btn-ghost" onClick={() => setI(Math.min(qs.length - 1, idx + 1))}>
          Next ▶
        </button>
        <label className="ml-4 flex items-center gap-1 text-sm">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Follow the live question
        </label>
        <span className="text-xs text-slate-500">← → keys also work. Print gives one question per page.</span>
      </div>
      <div className="no-print">
        <Slide q={qs[idx]} answers={answers} live={qs[idx].id === liveId} />
      </div>
      <div className="hidden print:block">
        {qs.map((q) => (
          <div key={q.id} className="break-after-page">
            <Slide q={q} answers={answers} />
          </div>
        ))}
      </div>
    </>
  );
}

function Slide({ q, answers, live }: { q: Question; answers: boolean; live?: boolean }) {
  return (
    <div className="relative mx-auto flex aspect-video w-full max-w-6xl flex-col rounded-2xl border border-ink-600 bg-ink-800 p-10 print:aspect-auto print:min-h-[90vh] print:border-gray-400 print:bg-white">
      <div className="mb-4 flex items-center gap-3 text-sm uppercase tracking-widest text-gold print:text-black">
        <span>{BANK_LABELS[q.bank]}</span>
        <span className="text-slate-500">·</span>
        <span>{q.label}</span>
        {live && <span className="ml-auto rounded-full bg-danger px-3 py-0.5 text-xs font-bold text-white">ON SCREEN NOW</span>}
      </div>
      <div className="text-4xl font-bold leading-snug print:text-3xl">{q.text}</div>
      {q.options && (
        <div className="mt-6 grid grid-cols-2 gap-4">
          {OPTION_KEYS.map((k) => (
            <div key={k} className={`rounded-xl border px-5 py-3 text-2xl ${answers && q.answer === k ? 'border-win bg-win/20 font-bold text-emerald-300 print:text-black print:underline' : 'border-ink-600 print:border-gray-300'}`}>
              <span className="mr-2 font-display text-gold print:text-black">{k}</span>
              {q.options![k]}
            </div>
          ))}
        </div>
      )}
      {answers && (q.answerText || (q.options && !q.answer)) && (
        <div className={`mt-4 text-2xl ${q.answerText ? 'text-emerald-300' : 'text-danger'} print:text-black`}>{q.answerText ? `Answer: ${q.answerText}` : '⚠ No answer set'}</div>
      )}
      <div className="mt-auto space-y-2 pt-6">
        {q.hostNotes && <div className="rounded-lg bg-stage/15 px-4 py-2 text-xl text-stage-light print:text-black">🎤 {q.hostNotes}</div>}
        {q.cueNotes && <div className="rounded-lg bg-gold/10 px-4 py-2 text-lg text-gold print:text-black">🎬 {q.cueNotes}</div>}
        {q.media && <div className="text-sm text-slate-400">📎 {q.media.type}: {q.media.url}</div>}
      </div>
    </div>
  );
}
