import { useEffect, useState } from 'react';
import type { Bank } from '../../../shared/types';
import { BANKS, BANK_LABELS, OPTION_KEYS } from '../../../shared/types';
import { useFullState } from '../lib/socket';
import { playSfx, unlockAudio } from '../lib/sfx';
import { LoginGate, useStaffLogin } from './AdminPage';

const SFX = ['tick', 'boom', 'correct', 'wrong', 'buzz', 'reveal', 'lifeline', 'fanfare', 'whoosh'] as const;

export default function CuesPage() {
  const { secret, login, error } = useStaffLogin('host');
  const s = useFullState();
  const [answers, setAnswers] = useState(true);
  const [banks, setBanks] = useState<Bank[]>(['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer']);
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
