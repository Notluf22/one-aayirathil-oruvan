import { useState } from 'react';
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
