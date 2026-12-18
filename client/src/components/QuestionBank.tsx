import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import type { AdminCommand, Bank, Question, ShowState } from '../../../shared/types';
import { SHEET_COLUMNS, questionToRow, rowToQuestion } from '../../../shared/sheet';
import { BANKS, BANK_LABELS, OPTION_KEYS } from '../../../shared/types';

const COLUMNS = SHEET_COLUMNS;
const toRow = questionToRow;
const fromRow = rowToQuestion;

export default function QuestionBank({ s, run, secret }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; secret: string }) {
  const [bank, setBank] = useState<Bank>('bomb');
  const [editing, setEditing] = useState<Question | null>(null);
  const [msg, setMsg] = useState('');
  const list = useMemo(() => s.questions.filter((q) => q.bank === bank).sort((a, b) => a.order - b.order), [s.questions, bank]);

  const exportXlsx = (rows: Question[], name: string) => {
    const ws = XLSX.utils.json_to_sheet(rows.map(toRow), { header: COLUMNS });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    XLSX.writeFile(wb, name);
  };

  const importFile = async (f: File, mode: 'replace' | 'append') => {
    const wb = XLSX.read(await f.arrayBuffer());
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const qs = rows.map(fromRow).filter((q): q is Partial<Question> => !!q);
    if (mode === 'replace' && !confirm(`Replace ALL ${s.questions.length} questions with ${qs.length} from ${f.name}?`)) return;
    const r = (await run({ type: 'replaceQuestions', questions: qs as Question[], mode })) as { ok: boolean };
    setMsg(r.ok ? `Imported ${qs.length} questions` : 'Import failed — check the bank & question columns');
  };

  const blank = (): Question => ({ id: `q-${Date.now().toString(36)}`, bank, order: (list.at(-1)?.order ?? 0) + 1, label: `Q${list.length + 1}`, text: '', timerSec: 0, options: bank === 'buzzer' || bank === 'paper' ? undefined : { A: '', B: '', C: '', D: '' } });

  return (
    <div className="grid gap-4 p-4 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-3">
        <div className="panel space-y-2">
          <div className="panel-title">Built-in questions</div>
          <p className="text-xs text-slate-400">The final question set that ships with the app (all rounds, answers, host inputs and media). Use this if the live site still shows older questions.</p>
          <button className="btn-gold w-full" onClick={() => confirm('Replace ALL questions with the built-in final set? Any edits made on this site will be lost.') && run({ type: 'loadBuiltinQuestions' })}>
            ⟳ Load built-in final questions
          </button>
        </div>
        <SheetSync s={s} secret={secret} />
        <div className="panel">
          <div className="panel-title">Excel import / export</div>
          <p className="mb-2 text-xs text-slate-400">
            Columns: <span className="font-mono text-slate-300">{COLUMNS.join(', ')}</span>. Bank is one of {BANKS.join(', ')}. Leave A–D empty for open-ended questions.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => exportXlsx(s.questions, 'one-questions.xlsx')}>
              ⬇ Export all (.xlsx)
            </button>
            <button className="btn-ghost" onClick={() => exportXlsx([], 'one-questions-template.xlsx')}>
              ⬇ Blank template
            </button>
            <label className="btn-primary cursor-pointer">
              ⬆ Import & replace all
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0], 'replace')} />
            </label>
            <label className="btn-ghost cursor-pointer">
              ⬆ Import & add
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0], 'append')} />
            </label>
          </div>
          {msg && <div className="mt-2 text-sm text-win">{msg}</div>}
        </div>

        <div className="panel">
          <div className="mb-3 flex flex-wrap gap-1">
            {BANKS.map((b) => (
              <button key={b} onClick={() => setBank(b)} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${b === bank ? 'bg-gold text-ink-900' : 'bg-ink-700'}`}>
                {BANK_LABELS[b]} ({s.questions.filter((q) => q.bank === b).length})
                {b !== 'reserve' && s.questions.some((q) => q.bank === b && (q.options ? !q.answer : !q.answerText)) && ' ⚠'}
              </button>
            ))}
          </div>
          <div className="max-h-[60vh] space-y-1 overflow-auto">
            {list.map((q) => (
              <button key={q.id} onClick={() => setEditing(q)} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${editing?.id === q.id ? 'bg-stage/30 ring-1 ring-stage' : 'bg-ink-700 hover:bg-ink-600'}`}>
                <span className="mr-2 text-xs text-gold">
                  #{q.order} {q.label}
                </span>
                {q.text.slice(0, 110)}
                {q.media && <span className="ml-1">📎</span>}
                {(q.options ? !q.answer : !q.answerText) && q.bank !== 'reserve' && <span className="ml-2 rounded bg-danger/30 px-1.5 text-[10px] font-bold text-red-300">NO ANSWER</span>}
              </button>
            ))}
          </div>
          <button className="btn-primary mt-3" onClick={() => setEditing(blank())}>
            + New question
          </button>
        </div>
      </div>

      {editing ? (
        <QuestionEditor key={editing.id} q={editing} run={run} secret={secret} onDone={() => setEditing(null)} />
      ) : (
        <div className="panel text-sm text-slate-500">Select a question to edit.</div>
      )}
    </div>
  );
}

function QuestionEditor({ q, run, secret, onDone }: { q: Question; run: (c: AdminCommand) => Promise<unknown>; secret: string; onDone: () => void }) {
  const [f, setF] = useState<Question>(structuredClone(q));
  const [err, setErr] = useState('');
  const set = <K extends keyof Question>(k: K, v: Question[K]) => setF({ ...f, [k]: v });
  const hasOpts = !!f.options;

  const upload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    setErr('Uploading…');
    const r = await fetch('/api/media', { method: 'POST', body: fd, headers: { 'x-admin-password': secret } });
    const j = await r.json().catch(() => ({ error: `Upload failed (${r.status})` }));
    setErr('');
    if (r.ok) set('media', { type: j.type, url: j.url });
    else setErr(j.error ?? 'Upload failed');
  };

  const uploadOptionImage = async (k: 'A' | 'B' | 'C' | 'D', file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch('/api/media', { method: 'POST', body: fd, headers: { 'x-admin-password': secret } });
    const j = await r.json();
    if (r.ok) set('optionImages', { ...(f.optionImages ?? {}), [k]: j.url });
    else setErr(j.error ?? 'Upload failed');
  };

  const save = async () => {
    if (!f.text.trim()) return setErr('Question text is required');
    if (hasOpts && OPTION_KEYS.some((k) => !f.options![k].trim() && !f.optionImages?.[k])) return setErr('Each option needs text or an image');
    if (hasOpts && !f.answer) return setErr('Pick the correct answer');
    const r = (await run({ type: 'upsertQuestion', question: f })) as { ok: boolean; error?: string };
    if (r.ok) onDone();
    else setErr(r.error ?? 'Save failed');
  };

  return (
    <div className="panel space-y-3">
      <div className="panel-title">Edit question</div>
      <div className="grid grid-cols-4 gap-2">
        <label className="text-xs text-slate-400">
          Bank
          <select className="input mt-1" value={f.bank} onChange={(e) => set('bank', e.target.value as Bank)}>
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {BANK_LABELS[b]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Order
          <input className="input mt-1" type="number" value={f.order} onChange={(e) => set('order', Number(e.target.value))} />
        </label>
        <label className="text-xs text-slate-400">
          Label
          <input className="input mt-1" value={f.label} onChange={(e) => set('label', e.target.value)} />
        </label>
        <label className="text-xs text-slate-400">
          Timer (s, 0 = default)
          <input className="input mt-1" type="number" value={f.timerSec} onChange={(e) => set('timerSec', Number(e.target.value))} />
        </label>
      </div>
      <textarea className="input h-20" placeholder="Question (English)" value={f.text} onChange={(e) => set('text', e.target.value)} />
      <textarea className="input ml h-20" placeholder="ചോദ്യം (Malayalam)" value={f.textMl ?? ''} onChange={(e) => set('textMl', e.target.value)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hasOpts} onChange={(e) => setF({ ...f, options: e.target.checked ? { A: '', B: '', C: '', D: '' } : undefined, optionsMl: undefined, answer: undefined })} />
        Multiple choice (A–D)
      </label>
      {hasOpts && (
        <div className="grid grid-cols-2 gap-2">
          {OPTION_KEYS.map((k) => (
            <div key={k} className={`rounded-lg p-2 ${f.answer === k ? 'bg-win/15 ring-1 ring-win' : 'bg-ink-700'}`}>
              <label className="mb-1 flex items-center gap-2 text-xs font-bold text-gold">
                <input type="radio" name="ans" checked={f.answer === k} onChange={() => set('answer', k)} /> {k} {f.answer === k && '(correct)'}
              </label>
              <input className="input mb-1" value={f.options![k]} onChange={(e) => set('options', { ...f.options!, [k]: e.target.value })} placeholder={`Option ${k} text (optional if image)`} />
              <div className="mb-1 flex items-center gap-2 text-xs">
                {f.optionImages?.[k] ? (
                  <>
                    <img src={f.optionImages[k]} className="h-10 rounded bg-white/5 object-contain" />
                    <button className="text-danger" onClick={() => set('optionImages', { ...f.optionImages, [k]: undefined })}>
                      remove image
                    </button>
                  </>
                ) : (
                  <label className="cursor-pointer text-stage-light underline">
                    + image (logo)
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadOptionImage(k, e.target.files[0])} />
                  </label>
                )}
              </div>
              <input className="input ml" value={f.optionsMl?.[k] ?? ''} onChange={(e) => set('optionsMl', { ...(f.optionsMl ?? { A: '', B: '', C: '', D: '' }), [k]: e.target.value })} placeholder="Malayalam" />
            </div>
          ))}
        </div>
      )}
      <input className="input" placeholder={hasOpts ? 'Explanation shown on reveal (optional)' : 'Answer (shown on reveal)'} value={f.answerText ?? ''} onChange={(e) => set('answerText', e.target.value)} />
      <input className="input" placeholder="Host notes (only on /host and /admin)" value={f.hostNotes ?? ''} onChange={(e) => set('hostNotes', e.target.value)} />
      <input className="input" placeholder="AV / stage cue notes" value={f.cueNotes ?? ''} onChange={(e) => set('cueNotes', e.target.value)} />
      <div className="flex items-center gap-2 text-sm">
        <label className="btn-ghost cursor-pointer">
          📎 Attach image / audio / video
          <input type="file" accept="image/*,audio/*,video/*,.mp3,.mp4,.m4a,.wav,.mov,.webm" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        <input className="input flex-1" placeholder="…or paste image/audio/video link" value={f.media?.url ?? ''} onChange={(e) => set('media', e.target.value ? { type: f.media?.type ?? 'image', url: e.target.value } : undefined)} />
        {f.media && (
          <select className="input w-24" value={f.media.type} onChange={(e) => set('media', { ...f.media!, type: e.target.value as 'image' })}>
            <option>image</option>
            <option>audio</option>
            <option>video</option>
          </select>
        )}
        {f.media && (
          <>
            <a href={f.media.url} target="_blank" className="text-stage-light underline">
              {f.media.type}
            </a>
            <button className="text-danger" onClick={() => set('media', undefined)}>
              remove
            </button>
          </>
        )}
      </div>
      {err && <div className="text-sm text-danger">{err}</div>}
      <div className="flex gap-2">
        <button className="btn-primary" onClick={save}>
          Save
        </button>
        <button className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn-red ml-auto" onClick={() => confirm('Delete this question?') && run({ type: 'deleteQuestion', questionId: q.id }).then(onDone)}>
          Delete
        </button>
      </div>
    </div>
  );
}

function SheetSync({ s, secret }: { s: ShowState; secret: string }) {
  const [url, setUrl] = useState(s.settings.sheetUrl);
  const [tab, setTab] = useState(s.settings.sheetTab);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const syncShow = async () => {
    if (!confirm('Load questions from the show sheet tabs (Round 1, Tiebraker1, Tiebraker2, Round 2, Buzzer, Questions)? Answers already set in the app are kept for matching questions.')) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/sheet-sync-show', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': secret }, body: JSON.stringify({ url }) });
      const j = await r.json();
      if (!r.ok) setMsg({ text: j.error, err: true });
      else
        setMsg({
          text: `Loaded ${j.count} questions (${Object.entries(j.tabs).map(([t, n]) => `${t}: ${n}`).join(', ')})${j.failed.length ? `. Could not read: ${j.failed.join(', ')}` : ''}${j.noAnswer ? `. ⚠ ${j.noAnswer} questions have no answer yet: set them below or add "Answer: B" as the last line of the cell in the sheet.` : ''}`,
          err: j.noAnswer > 0,
        });
    } catch {
      setMsg({ text: 'Server not reachable', err: true });
    }
    setBusy(false);
  };
  const sync = async () => {
    if (!confirm(`Replace all questions with tab "${tab}" of the Google Sheet?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/sheet-sync', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': secret }, body: JSON.stringify({ url, tab, mode: 'replace' }) });
      const j = await r.json();
      setMsg(r.ok ? { text: `Synced ${j.count} questions: ${Object.entries(j.counts).map(([b, n]) => `${b} ${n}`).join(', ')}` } : { text: j.error, err: true });
    } catch {
      setMsg({ text: 'Server not reachable', err: true });
    }
    setBusy(false);
  };
  return (
    <div className="panel">
      <div className="panel-title">Google Sheet sync</div>
      <p className="mb-2 text-xs text-slate-400">
        Share the sheet as <b>Anyone with the link → Viewer</b>. The server laptop needs internet only while syncing, and the questions are saved locally afterwards. To mark an answer in the sheet, end the question cell with a line like <b>Answer: B</b>. Buzzer tab: the question, then the answer on the next line.
      </p>
      <input className="input mb-2" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
      <button className="btn-gold mb-2 w-full py-2.5" disabled={busy || !url} onClick={syncShow}>
        {busy ? 'Syncing…' : '⟳ Sync from show sheet (Round 1, Tiebraker1/2, Round 2, Buzzer, Questions)'}
      </button>
      <details className="text-xs text-slate-400">
        <summary className="cursor-pointer">Or sync a tab in the app's column format</summary>
        <div className="mt-2 flex gap-2">
          <input className="input w-40" value={tab} onChange={(e) => setTab(e.target.value)} placeholder="Tab name" />
          <button className="btn-ghost flex-1" disabled={busy || !url} onClick={sync}>
            Sync tab "{tab}"
          </button>
        </div>
      </details>
      {msg && <div className={`mt-2 text-sm ${msg.err ? 'text-danger' : 'text-win'}`}>{msg.text}</div>}
    </div>
  );
}
