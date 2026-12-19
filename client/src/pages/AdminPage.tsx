import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminCommand, Bank, LifelineId, LifelineStatus, Phase, Question, SfxCue, ShowState, Team } from '../../../shared/types';
import { BANK_LABELS, OPTION_KEYS, PHASES, PHASE_LABELS, SFX_CUES, SFX_LABELS } from '../../../shared/types';
import { auth, cmd, keepAuthed, useConnected, useFullState, useSfx } from '../lib/socket';
import { playSfx, setSoundOverrides, unlockAudio } from '../lib/sfx';
import { LifelineBadge, Logo, TimerRing } from '../components/Common';
import QuestionBank from '../components/QuestionBank';
import ChatBox from '../components/Chat';
import { useCountdown, fmt } from '../lib/useCountdown';

const PHASE_BANK: Partial<Record<Phase, Bank>> = { bomb: 'bomb', tiebreak: 'tiebreak', paper: 'paper', lifeline: 'lifeline', buzzer: 'buzzer' };

type Toast = { text: string; err?: boolean } | null;

export function useStaffLogin(role: 'admin' | 'host') {
  const key = `one-${role}-secret`;
  const [secret, setSecret] = useState<string | null>(sessionStorage.getItem(key));
  const [error, setError] = useState('');
  useEffect(() => {
    if (!secret) return;
    auth(role, secret).then((r) => {
      if (!r.ok) {
        sessionStorage.removeItem(key);
        setSecret(null);
        setError(r.error ?? 'Login failed');
      }
    });
    return keepAuthed(role, secret);
  }, [secret, role, key]);
  const login = async (pw: string) => {
    const r = await auth(role, pw);
    if (r.ok) {
      sessionStorage.setItem(key, pw);
      setSecret(pw);
      setError('');
    } else setError(r.error ?? 'Login failed');
  };
  return { secret, login, error };
}

export function LoginGate({ title, onLogin, error }: { title: string; onLogin: (pw: string) => void; error: string }) {
  const [pw, setPw] = useState('');
  return (
    <div className="stage-bg flex min-h-screen items-center justify-center p-6">
      <form
        className="glass w-full max-w-sm rounded-2xl p-8"
        onSubmit={(e) => {
          e.preventDefault();
          onLogin(pw);
        }}
      >
        <Logo className="mx-auto mb-4 w-56" />
        <div className="mb-4 text-center font-display text-xl font-bold tracking-widest text-gold">{title}</div>
        <input className="input mb-3 text-center text-lg" type="password" autoFocus placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {error && <div className="mb-3 text-center text-sm text-danger">{error}</div>}
        <button className="btn-primary w-full py-3">Enter</button>
      </form>
    </div>
  );
}

const s0 = (s: ShowState) => s.playingClip?.id === 'logo-animation';

export default function AdminPage() {
  const { secret, login, error } = useStaffLogin('admin');
  const state = useFullState();
  const connected = useConnected();
  const [tab, setTab] = useState<'live' | 'questions' | 'teams' | 'settings'>('live');
  const [toast, setToast] = useState<Toast>(null);
  const [sound, setSound] = useState(false);

  const onSfx = useCallback((c: Parameters<typeof playSfx>[0]) => sound && playSfx(c), [sound]);
  useSfx(onSfx);
  useEffect(() => setSoundOverrides(state?.settings.sounds), [state?.settings.sounds]);

  const run = useCallback(async (c: AdminCommand) => {
    const r = await cmd(c);
    if (!r.ok) {
      setToast({ text: r.error ?? 'Failed', err: true });
      setTimeout(() => setToast(null), 2500);
    }
    return r;
  }, []);

  useShortcuts(state, run, tab === 'live');

  if (!secret) return <LoginGate title="ADMIN CONSOLE" onLogin={login} error={error} />;
  if (!state) return <div className="flex h-screen items-center justify-center text-slate-400">Loading show…</div>;

  return (
    <div className="min-h-screen bg-ink-900 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-ink-600 bg-ink-950/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 px-4 py-2">
          <Logo className="h-9" />
          <div className="flex flex-wrap gap-1">
            {PHASES.map((p) => (
              <button
                key={p}
                onClick={() => p !== state.phase && run({ type: 'setPhase', phase: p })}
                className={`rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${p === state.phase ? 'bg-gold text-ink-900' : 'bg-ink-700 text-slate-300 hover:bg-ink-600'}`}
              >
                {PHASE_LABELS[p]}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs">
            <button
              className={`btn py-1 text-xs ${state.playingClip?.id === 'launch' ? 'bg-danger text-white' : 'bg-gold text-ink-900 hover:bg-gold-light'}`}
              onClick={() => run(state.playingClip?.id === 'launch' ? { type: 'stopClip' } : { type: 'playClip', id: 'launch' })}
            >
              {state.playingClip?.id === 'launch' ? '■ Stop launch' : '🚀 Launch video'}
            </button>
            <button
              className={`btn py-1 text-xs ${s0(state) ? 'bg-danger text-white' : 'bg-stage text-white hover:bg-stage-light'}`}
              onClick={() => run(s0(state) ? { type: 'stopClip' } : { type: 'playClip', id: 'logo-animation' })}
            >
              {s0(state) ? '■ Stop logo' : '▶ Logo animation'}
            </button>
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-win' : 'bg-danger animate-pulse'}`} />
            <button className={`btn-ghost py-1 text-xs ${sound ? 'border-win text-win' : ''}`} onClick={() => (unlockAudio(), setSound(!sound))}>
              {sound ? '🔊 Sound on' : '🔈 Sound off'}
            </button>
            {(['display', 'host', 'play', 'cues'] as const).map((r) => (
              <Link key={r} to={`/${r}`} target="_blank" className="btn-ghost py-1 text-xs">
                /{r}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex gap-1 px-4">
          {(['live', 'questions', 'teams', 'settings'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-t-md px-4 py-1.5 text-sm font-semibold capitalize ${tab === t ? 'bg-ink-800 text-white' : 'text-slate-400 hover:text-white'}`}>
              {t === 'live' ? 'Live Control' : t}
            </button>
          ))}
        </div>
      </header>

      {tab === 'live' && <LiveControl s={state} run={run} />}
      {tab === 'questions' && <QuestionBank s={state} run={run} secret={secret} />}
      {tab === 'teams' && <TeamsTab s={state} run={run} />}
      {tab === 'settings' && <SettingsTab s={state} run={run} secret={secret} />}

      {toast && <div className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-semibold shadow-xl ${toast.err ? 'bg-danger' : 'bg-win text-ink-900'}`}>{toast.text}</div>}
    </div>
  );
}

// -------------------------------------------------------------------- keyboard

function useShortcuts(s: ShowState | null, run: (c: AdminCommand) => void, enabled: boolean) {
  useEffect(() => {
    if (!s || !enabled) return;
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        if (s.phase === 'buzzer') {
          if (s.buzzer.status === 'locked' && !s.buzzer.queue.length) run({ type: 'armBuzzer' });
        } else if (s.timer?.running) run({ type: 'timerPause' });
        else if (s.phase !== 'lifeline' || s.timer) run({ type: 'timerStart' });
      } else if (k === 'enter') {
        e.preventDefault();
        const next = nextStage(s);
        if (next) run({ type: 'setStage', stage: next });
      } else if (k === 'n') run({ type: 'nextQuestion' });
      else if (k === 'c') run({ type: 'markCorrect' });
      else if (k === 'w') run({ type: 'markWrong' });
      else if (k === 'p') run({ type: 'passBuzzer' });
      else if (k === 'escape') run({ type: 'setOverlay', overlay: 'none' });
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [s, run, enabled]);
}

function nextStage(s: ShowState) {
  if (!s.currentQuestionId) return null;
  const q = s.questions.find((x) => x.id === s.currentQuestionId);
  if (s.stage === 'hidden') return s.phase === 'tiebreak' && q?.options ? 'options' : 'full';
  if (s.stage === 'options') return 'full';
  if (s.stage === 'full') return 'revealed';
  return null;
}

// -------------------------------------------------------------------- live

function LiveControl({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const phaseBank = PHASE_BANK[s.phase];
  const [picked, setPicked] = useState<Bank | null>(null);
  useEffect(() => setPicked(null), [s.phase]);
  const bank: Bank = picked ?? phaseBank ?? 'bomb';
  const list = useMemo(() => s.questions.filter((q) => q.bank === bank).sort((a, b) => a.order - b.order), [s.questions, bank]);
  const cur = s.questions.find((q) => q.id === s.currentQuestionId) ?? null;
  const onstage = s.phase === 'lifeline' || s.phase === 'buzzer';

  return (
    <div className="grid gap-4 p-4 xl:grid-cols-[1.25fr_1fr_1fr]">
      {/* LEFT: questions */}
      <div className="space-y-4">
        <div className="panel">
          <div className="mb-2 flex flex-wrap gap-1">
            {(['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer', 'reserve'] as Bank[]).map((b) => (
              <button key={b} onClick={() => setPicked(b)} className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${b === bank ? 'bg-stage text-white' : 'bg-ink-700 text-slate-400 hover:text-white'}`}>
                {BANK_LABELS[b]} ({s.questions.filter((q) => q.bank === b).length})
              </button>
            ))}
          </div>
          <div className="panel-title flex items-center justify-between">
            <span>
              {BANK_LABELS[bank]} — {list.length} questions
            </span>
            {phaseBank && (
              <button className="btn-primary py-1 text-xs" onClick={() => run({ type: 'nextQuestion' })}>
                Next question ▶ <kbd className="opacity-60">N</kbd>
              </button>
            )}
          </div>
          {!phaseBank && <div className="mb-2 rounded-md bg-gold/15 px-2 py-1 text-xs text-gold">You're on {PHASE_LABELS[s.phase]}. Click a round in the top bar (e.g. Bomb in the Question) to start; N then plays that round's questions in order.</div>}
          {!list.length && <div className="text-sm text-slate-500">No questions in this bank. Add or sync them in the Questions tab.</div>}
          <div className="flex flex-wrap gap-1.5">
            {list.map((q, i) => (
              <button
                key={q.id}
                title={q.text}
                onClick={() => run({ type: 'pushQuestion', questionId: q.id })}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${q.id === s.currentQuestionId ? 'bg-gold text-ink-900' : 'bg-ink-700 hover:bg-ink-600'}`}
              >
                {i + 1}. {q.label}
              </button>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">On screen now</div>
          {cur ? <CurrentQuestion s={s} q={cur} run={run} /> : <div className="text-sm text-slate-500">Nothing pushed. Display shows the round title card.</div>}
        </div>
      </div>

      {/* CENTER: phase controls */}
      <div className="space-y-4">
        <TimerPanel s={s} run={run} />
        <ClipsPanel s={s} run={run} />
        {s.phase === 'paper' && <QualifiersPanel s={s} run={run} />}
        {s.phase === 'lifeline' && <LifelinePanel s={s} run={run} />}
        {s.phase === 'buzzer' && <BuzzerPanel s={s} run={run} />}
        {(onstage || s.phase === 'results') && (
          <div className="panel">
            <ScoresButton s={s} run={run} />
          </div>
        )}
        {onstage && (
          <div className="panel">
            <MarkButtons s={s} run={run} keys />
          </div>
        )}
        {s.phase === 'results' && (
          <div className="panel">
            <div className="panel-title">Results</div>
            <button className="btn-gold w-full" onClick={() => run({ type: 'setOverlay', overlay: 'podium' })}>
              🏆 Show podium + fanfare
            </button>
          </div>
        )}
        <Shortcuts />
      </div>

      {/* RIGHT: teams */}
      <div className="space-y-4">
        <ChatBox s={s} run={run} me="admin" />
        {onstage || s.phase === 'results' ? <Scoreboard s={s} run={run} /> : <FloorInfo s={s} />}
        <DevicesPanel s={s} run={run} />
        <div className="panel max-h-64 overflow-auto">
          <div className="panel-title">Log</div>
          {s.log.slice(0, 40).map((l, i) => (
            <div key={i} className="text-xs text-slate-400">
              <span className="tabular text-slate-600">{new Date(l.at).toLocaleTimeString()}</span> {l.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CurrentQuestion({ s, q, run }: { s: ShowState; q: Question; run: (c: AdminCommand) => Promise<unknown> }) {
  const stageBtn = (stage: ShowState['stage'], label: string, cls = 'btn-ghost') => (
    <button className={`${cls} ${s.stage === stage ? 'ring-2 ring-gold' : ''}`} onClick={() => run({ type: 'setStage', stage })}>
      {label}
    </button>
  );
  return (
    <div>
      <div className="mb-1 text-xs text-slate-400">
        {q.label} · stage: <b className="text-gold">{s.stage}</b>
      </div>
      <div className="text-lg font-semibold">{q.text}</div>
      {q.textMl && <div className="ml text-sm text-slate-400">{q.textMl}</div>}
      {q.options && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {OPTION_KEYS.map((k) => (
            <div key={k} className={`rounded-md px-2 py-1 text-sm ${q.answer === k ? 'bg-win/25 font-bold text-emerald-300 ring-1 ring-win' : 'bg-ink-700'}`}>
              {k}. {q.options![k]}
            </div>
          ))}
        </div>
      )}
      {q.options && <LockRow s={s} run={run} />}
      <AfterClipButton s={s} q={q} run={run} />
      {q.answerText && <div className="mt-2 rounded-md bg-win/15 px-2 py-1 text-sm text-emerald-300">Answer: {q.answerText}</div>}
      {(q.options ? !q.answer : !q.answerText) && <div className="mt-2 rounded-md bg-danger/20 px-2 py-1 text-sm font-semibold text-red-300">⚠ No answer set — edit it in the Questions tab before revealing</div>}
      {q.hostNotes && <div className="mt-2 rounded-md bg-stage/10 px-2 py-1 text-xs text-stage-light">🎤 {q.hostNotes}</div>}
      {q.cueNotes && <div className="mt-1 rounded-md bg-gold/10 px-2 py-1 text-xs text-gold">🎬 {q.cueNotes}</div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {stageBtn('hidden', 'Slate')}
        {q.options && s.phase === 'tiebreak' && stageBtn('options', 'Show options only')}
        {stageBtn('full', 'Show question', 'btn-primary')}
        {stageBtn('revealed', 'Reveal answer', 'btn-green')}
        <button className="btn-ghost" onClick={() => run({ type: 'clearQuestion' })}>
          Clear
        </button>
      </div>
      {q.media && (
        <div className="mt-2 flex items-center gap-2 rounded-md bg-ink-700 px-2 py-1 text-sm">
          <span className="flex-1">📎 {q.media.type} — {s.media.playing ? 'playing' : 'paused'}</span>
          <button className="btn-ghost py-0.5" onClick={() => run({ type: 'media', action: s.media.playing ? 'pause' : 'play' })}>
            {s.media.playing ? '❚❚ Pause' : '▶ Play'}
          </button>
          <button className="btn-ghost py-0.5" onClick={() => run({ type: 'media', action: 'restart' })}>
            ↺ Restart
          </button>
        </div>
      )}
      <div className="mt-1 text-[11px] text-slate-500">Enter = next step ({s.phase === 'tiebreak' ? 'slate → options → question → reveal' : 'slate → question → reveal'})</div>
    </div>
  );
}

export function LockRow({ s, run, big }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; big?: boolean }) {
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <span className="mr-1 text-xs text-slate-400">Team's answer:</span>
      {OPTION_KEYS.map((k) => (
        <button
          key={k}
          disabled={s.stage === 'revealed'}
          onClick={() => run({ type: 'lockOption', option: s.lockedOption === k ? null : k })}
          className={`btn font-display ${big ? 'h-12 w-12 text-xl' : 'h-8 w-8'} ${s.lockedOption === k ? 'bg-gold text-ink-900 ring-2 ring-gold-light' : 'bg-ink-700 text-gold hover:bg-ink-600'}`}
        >
          {k}
        </button>
      ))}
      {s.lockedOption && <span className="ml-1 text-xs text-gold">locked on screen → then Reveal</span>}
    </div>
  );
}

export function ScoresButton({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const on = s.overlay === 'scores';
  return (
    <button className={`${on ? 'btn-gold' : 'btn-ghost'} w-full`} onClick={() => run({ type: 'setOverlay', overlay: on ? 'none' : 'scores' })}>
      {on ? '✕ Hide scores' : '📊 Show scores on screen'}
    </button>
  );
}

export function TimerPanel({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const presets = s.phase === 'tiebreak' ? [s.settings.tiebreakOptionsSec, 20, 30] : s.phase === 'paper' ? [60, 120, 180] : [10, 30, 45, 60];
  const kind = s.phase === 'paper' ? 'paper' : 'question';
  if ((s.phase === 'lifeline' || s.phase === 'buzzer') && (!s.timer || s.timer.kind === 'question')) {
    return (
      <div className="panel text-sm text-slate-400">
        <div className="panel-title">Timer</div>
        No question timer in onstage rounds. Lifeline timers start from the lifeline buttons.
      </div>
    );
  }
  return (
    <div className="panel">
      <div className="panel-title">Timer {s.timer && <span className="text-slate-500">({s.timer.kind})</span>}</div>
      <div className="flex items-center gap-4">
        <TimerRing timer={s.timer} size={96} />
        {!s.timer && <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-ink-600 text-slate-600">—</div>}
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex gap-2">
            <button className="btn-primary flex-1" onClick={() => run(s.timer?.running ? { type: 'timerPause' } : { type: 'timerStart', kind: s.timer?.kind ?? kind })}>
              {s.timer?.running ? '❚❚ Pause' : '▶ Start'} <kbd className="opacity-60">Space</kbd>
            </button>
            <button className="btn-ghost" onClick={() => run({ type: 'timerReset' })}>
              ↺
            </button>
            <button className="btn-ghost" onClick={() => run({ type: 'timerClear' })}>
              ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <button key={p} className="btn-ghost px-2 py-1 text-xs" onClick={() => run({ type: 'timerStart', kind, seconds: p })}>
                {p}s
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function QualifiersPanel({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const [text, setText] = useState(s.qualifiers.join('\n'));
  useEffect(() => setText(s.qualifiers.join('\n')), [s.qualifiers]);
  const n = text.split('\n').filter((x) => x.trim()).length;
  return (
    <div className="panel">
      <div className="panel-title">Stage qualifiers ({n}/{s.settings.qualifierCount}) — one name per line, in order</div>
      <textarea className="input h-48 font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder={'Anu Joseph\nRahul Mathew\n…'} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => run({ type: 'setQualifiers', names: text.split('\n') })}>
          Save list
        </button>
        <button className="btn-gold" onClick={async () => (await run({ type: 'setQualifiers', names: text.split('\n') }), run({ type: 'setOverlay', overlay: 'qualifiers' }))}>
          Show on screen
        </button>
        <button className="btn-ghost" onClick={() => run({ type: 'setOverlay', overlay: 'none' })}>
          Hide
        </button>
        <button className="btn-ghost" onClick={async () => (await run({ type: 'setQualifiers', names: text.split('\n') }), run({ type: 'formTeams' }))}>
          Pair into teams (1+2, 3+4…)
        </button>
      </div>
    </div>
  );
}

export function LifelinePanel({ s, run, host }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; host?: boolean }) {
  const hot = s.teams.find((t) => t.id === s.hotSeatTeamId);
  const requests = s.teams.flatMap((t) => (Object.keys(t.lifelines) as LifelineId[]).filter((k) => t.lifelines[k] === 'requested').map((k) => ({ t, k })));
  const active = s.overlay === 'poll' || s.overlay === 'friend';
  return (
    <div className="panel space-y-3">
      <div className="panel-title">Hot seat & lifelines</div>
      <div className="flex flex-wrap gap-1">
        {s.teams.map((t) => (
          <button key={t.id} onClick={() => run({ type: 'setHotSeat', teamId: t.id })} className={`rounded-md px-2 py-1 text-xs font-bold ${t.id === s.hotSeatTeamId ? 'text-ink-900' : 'bg-ink-700'}`} style={t.id === s.hotSeatTeamId ? { background: t.color } : {}}>
            {t.name}
          </button>
        ))}
      </div>
      {requests.map(({ t, k }) => (
        <div key={t.id + k} className="flex items-center gap-2 rounded-lg border border-stage-light bg-stage/20 p-2 text-sm animate-pulse">
          <span className="flex-1">
            <b>{t.name}</b> requests {k === 'poll' ? 'Audience Poll' : 'Meet a Friend'}
          </span>
          <button className="btn-green py-1" onClick={() => run({ type: 'startLifeline', teamId: t.id, lifeline: k })}>
            Approve
          </button>
          {!host && (
            <button className="btn-ghost py-1" onClick={() => run({ type: 'setLifeline', teamId: t.id, lifeline: k, status: 'available' })}>
              Deny
            </button>
          )}
        </div>
      ))}
      {!hot && <div className="text-xs text-gold">Pick the team on the hot seat above to use a lifeline.</div>}
      {hot && !active && (
        <div className="space-y-1">
          <div className="text-xs text-slate-400">
            Team chose a lifeline? Tap it for <b style={{ color: hot.color }}>{hot.name}</b>:
          </div>
          <div className="flex gap-2">
            <button className={`btn-primary flex-1 ${host ? 'py-4 text-base' : ''} disabled:opacity-30`} disabled={hot.lifelines.poll === 'used'} onClick={() => run({ type: 'startLifeline', teamId: hot.id, lifeline: 'poll' })}>
              ✋ Audience Poll{hot.lifelines.poll === 'used' ? ' (used)' : ''}
            </button>
            <button className={`btn-primary flex-1 ${host ? 'py-4 text-base' : ''} disabled:opacity-30`} disabled={hot.lifelines.friend === 'used'} onClick={() => run({ type: 'startLifeline', teamId: hot.id, lifeline: 'friend' })}>
              🤝 Meet a Friend{hot.lifelines.friend === 'used' ? ' (used)' : ` (${fmt(s.settings.friendSec * 1000)})`}
            </button>
          </div>
        </div>
      )}
      {s.overlay === 'poll' && !host && <PollEditor s={s} run={run} />}
      {active && (
        <button className="btn-gold w-full" onClick={() => run({ type: 'endLifeline' })}>
          End lifeline → back to question
        </button>
      )}
    </div>
  );
}

function PollEditor({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const [pct, setPct] = useState(s.poll.pct);
  return (
    <div className="rounded-lg bg-ink-700 p-3">
      <div className="mb-2 text-xs text-slate-400">Hand count result (%)</div>
      <div className="grid grid-cols-4 gap-2">
        {OPTION_KEYS.map((k) => (
          <label key={k} className="text-center text-xs font-bold text-gold">
            {k}
            <input className="input mt-1 text-center" type="number" min={0} max={100} value={pct[k]} onChange={(e) => setPct({ ...pct, [k]: Number(e.target.value) })} />
          </label>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button className="btn-primary flex-1" onClick={() => run({ type: 'setPoll', pct, showChart: true })}>
          Show chart
        </button>
        <button className="btn-ghost" onClick={() => run({ type: 'setPoll', showChart: false })}>
          Hide chart
        </button>
      </div>
    </div>
  );
}

export function BuzzerPanel({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const b = s.buzzer;
  const first = b.queue[0];
  return (
    <div className="panel space-y-3">
      <div className="panel-title">Buzzer</div>
      <div
        className={`rounded-lg py-3 text-center text-xl font-black uppercase tracking-widest ${b.status === 'armed' ? 'bg-win text-ink-900 animate-pulse' : b.status === 'buzzed' ? 'bg-gold text-ink-900' : 'bg-ink-700 text-slate-400'}`}
      >
        {b.status}
      </div>
      <div className="flex gap-2">
        <button className="btn-green flex-1 py-3" onClick={() => run({ type: 'armBuzzer' })}>
          Arm <kbd className="opacity-60">Space</kbd>
        </button>
        <button className="btn-ghost flex-1" onClick={() => run({ type: 'lockBuzzer' })}>
          Lock
        </button>
        <button className="btn-ghost flex-1" onClick={() => run({ type: 'resetBuzzer' })}>
          Reset
        </button>
        <button className="btn-ghost flex-1" disabled={!b.queue.length} onClick={() => run({ type: 'passBuzzer' })}>
          Pass <kbd className="opacity-60">P</kbd>
        </button>
      </div>
      <div className="space-y-1">
        {b.queue.map((e, i) => {
          const t = s.teams.find((x) => x.id === e.teamId);
          return (
            <div key={e.teamId} className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm ${i === b.activeIndex && b.status === 'buzzed' ? 'bg-gold/20 ring-1 ring-gold' : 'bg-ink-700'} ${e.passed ? 'opacity-40 line-through' : ''}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: t?.color }} />
              <span className="flex-1 font-semibold">
                {i + 1}. {t?.name} <span className="font-normal text-slate-400">({e.playerName})</span>
              </span>
              <span className="tabular text-xs text-slate-400">{i === 0 ? `${(e.deltaMs / 1000).toFixed(2)}s` : `+${((e.deltaMs - first.deltaMs) / 1000).toFixed(2)}s`}</span>
            </div>
          );
        })}
        {!b.queue.length && <div className="text-xs text-slate-500">No buzzes yet.</div>}
      </div>
    </div>
  );
}

function Scoreboard({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  return (
    <div className="panel">
      <div className="panel-title flex items-center justify-between">
        <span>Scoreboard</span>
        <button className="btn-ghost py-0.5 text-xs" disabled={!s.scoreUndo.length} onClick={() => run({ type: 'undoScore' })}>
          ↶ Undo
        </button>
      </div>
      <div className="space-y-2">
        {s.teams.map((t) => (
          <TeamRow key={t.id} t={t} s={s} run={run} />
        ))}
      </div>
    </div>
  );
}

function TeamRow({ t, s, run }: { t: Team; s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  const cycle = (st: LifelineStatus): LifelineStatus => (st === 'used' ? 'available' : 'used');
  return (
    <div className={`rounded-lg border border-ink-600 bg-ink-700/60 p-2 ${t.id === s.hotSeatTeamId ? 'ring-1 ring-gold' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="h-8 w-1.5 rounded" style={{ background: t.color }} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">{t.name}</div>
          <div className="truncate text-[11px] text-slate-400">{t.players.filter(Boolean).join(' & ') || 'no players'}</div>
        </div>
        <div className="tabular w-12 text-right text-xl font-bold" style={{ color: t.color }}>
          {t.score}
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {[10, 5, -5, -10].map((d) => (
          <button key={d} className={`btn px-1.5 py-0.5 text-xs ${d > 0 ? 'bg-win/20 text-emerald-300' : 'bg-danger/20 text-red-300'}`} onClick={() => run({ type: 'score', teamId: t.id, delta: d })}>
            {d > 0 ? '+' : ''}
            {d}
          </button>
        ))}
        <CustomPoints t={t} run={run} />
        <button className={`btn px-1.5 py-0.5 text-xs ${t.lockedOut ? 'bg-danger text-white' : 'bg-ink-600'}`} onClick={() => run({ type: 'setLockout', teamId: t.id, locked: !t.lockedOut })}>
          🔒
        </button>
        <span className="ml-auto flex gap-1">
          {(['poll', 'friend'] as const).map((k) => (
            <button key={k} title="Click to toggle used/available" onClick={() => run({ type: 'setLifeline', teamId: t.id, lifeline: k, status: cycle(t.lifelines[k]) })}>
              <LifelineBadge kind={k} status={t.lifelines[k]} small />
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}

export function ClipsPanel({ s, run, host }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; host?: boolean }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch('/api/media', { method: 'POST', body: fd, headers: { 'x-admin-password': sessionStorage.getItem('one-admin-secret') ?? '' } });
    const j = await r.json().catch(() => ({ error: `Upload failed (${r.status})` }));
    if (r.ok) await run({ type: 'addClip', name: file.name.replace(/\.[^.]+$/, ''), url: j.url, clipType: j.type });
    else alert(j.error ?? 'Upload failed');
    setBusy(false);
  };
  return (
    <div className="panel">
      <div className="panel-title flex items-center justify-between">
        <span>Stage clips (logo animation, stings)</span>
        {s.playingClip && (
          <button className="btn-red py-0.5 text-xs" onClick={() => run({ type: 'stopClip' })}>
            ■ Stop
          </button>
        )}
      </div>
      <div className="space-y-1">
        {s.clips.map((c) => {
          const on = s.playingClip?.id === c.id;
          return (
            <div key={c.id} className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm ${on ? 'bg-danger/20 ring-1 ring-danger' : 'bg-ink-700'}`}>
              <span>{c.type === 'video' ? '🎬' : c.type === 'audio' ? '🎵' : '🖼'}</span>
              <span className="flex-1 truncate">{c.name}</span>
              <button className={on ? 'btn-red py-0.5' : 'btn-primary py-0.5'} onClick={() => run(on ? { type: 'stopClip' } : { type: 'playClip', id: c.id })}>
                {on ? '■ Stop' : '▶ Play on screen'}
              </button>
              {!host && !['launch', 'logo-animation', 'jy-logo'].includes(c.id) && (
                <button className="text-slate-500 hover:text-danger" onClick={() => confirm(`Delete ${c.name}?`) && run({ type: 'deleteClip', id: c.id })}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
        {!s.clips.length && <div className="text-xs text-slate-500">No clips yet.</div>}
      </div>
      {!host && (
        <label className="btn-ghost mt-2 w-full cursor-pointer">
          {busy ? 'Uploading…' : '+ Upload video / audio / image'}
          <input type="file" accept="video/*,audio/*,image/*,.mp3,.mp4,.m4a,.wav,.mov,.webm" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      )}
    </div>
  );
}

function FloorInfo({ s }: { s: ShowState }) {
  const steps: Record<string, string[]> = {
    standby: ['Display shows the logo slate.', 'Click a round above to begin.'],
    bomb: ['N → push next question (slate).', 'Enter → show question + options.', 'Space (or ▶ Start) → start the 30s bomb timer when you are ready.', 'At zero the answer is revealed automatically. Wrong spots leave the floor.'],
    tiebreak: ['N → push question (slate).', 'Enter → options only.', 'Enter → show question.', 'Space → start timer; the answer is revealed when time runs out.'],
    paper: ['Push the paper question & start timer.', 'Collect papers; type the first 12 correct names in order.', 'Show qualifiers on screen, then pair them into teams.'],
  };
  return (
    <div className="panel">
      <div className="panel-title">Run sheet — {PHASE_LABELS[s.phase]}</div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-300">{(steps[s.phase] ?? []).map((x) => <li key={x}>{x}</li>)}</ol>
    </div>
  );
}

function DevicesPanel({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  return (
    <div className="panel">
      <div className="panel-title">Contestant phones (team PINs in Teams tab)</div>
      <div className="grid grid-cols-2 gap-1.5">
        {s.teams.map((t) => {
          const devs = s.devices.filter((d) => d.teamId === t.id);
          return (
            <div key={t.id} className="rounded-md bg-ink-700 px-2 py-1 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span style={{ color: t.color }}>{t.name}</span>
                <span className="text-slate-400">PIN {t.pin} · {devs.length}/2</span>
              </div>
              {devs.map((d) => (
                <div key={d.deviceId} className="flex items-center gap-1 text-slate-300">
                  <span className={`h-1.5 w-1.5 rounded-full ${d.connected ? 'bg-win' : 'bg-danger'}`} />
                  <span className="flex-1 truncate">{d.playerName}</span>
                  <button className="text-slate-500 hover:text-danger" onClick={() => run({ type: 'kickDevice', deviceId: d.deviceId })}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Shortcuts() {
  return (
    <div className="panel text-xs text-slate-400">
      <div className="panel-title">Keyboard</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
        <span><kbd className="text-gold">N</kbd> next question</span>
        <span><kbd className="text-gold">Enter</kbd> next step / reveal</span>
        <span><kbd className="text-gold">Space</kbd> timer / arm buzzer</span>
        <span><kbd className="text-gold">C</kbd> / <kbd className="text-gold">W</kbd> correct / wrong</span>
        <span><kbd className="text-gold">P</kbd> pass buzzer</span>
        <span><kbd className="text-gold">Esc</kbd> close overlay</span>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- teams

function TeamsTab({ s, run }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown> }) {
  return (
    <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
      {s.teams.map((t) => (
        <TeamEditor key={t.id} t={t} run={run} />
      ))}
    </div>
  );
}

function TeamEditor({ t, run }: { t: Team; run: (c: AdminCommand) => Promise<unknown> }) {
  const [name, setName] = useState(t.name);
  const [color, setColor] = useState(t.color);
  const [p1, setP1] = useState(t.players[0]);
  const [p2, setP2] = useState(t.players[1]);
  const [pin, setPin] = useState(t.pin);
  useEffect(() => {
    setPin(t.pin);
    setName(t.name);
    setColor(t.color);
    setP1(t.players[0]);
    setP2(t.players[1]);
  }, [t]);
  return (
    <div className="panel space-y-2">
      <div className="panel-title" style={{ color: t.color }}>
        Team {t.id}
      </div>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" />
      <input className="input" value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1" />
      <input className="input" value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2" />
      <label className="flex items-center gap-2 text-xs text-slate-400">
        Phone login PIN
        <input className="input tabular w-24" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </label>
      <div className="flex items-center gap-2">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-14 rounded bg-transparent" />
        <button className="btn-primary flex-1" onClick={() => run({ type: 'updateTeam', teamId: t.id, name, color, players: [p1, p2], pin })}>
          Save
        </button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- settings

function SettingsTab({ s, run, secret }: { s: ShowState; run: (c: AdminCommand) => Promise<{ ok?: boolean } | unknown>; secret: string }) {
  const [form, setForm] = useState(s.settings);
  const [msg, setMsg] = useState('');
  const num = (k: keyof typeof form, label: string) => (
    <label className="text-xs text-slate-400">
      {label}
      <input className="input mt-1" type="number" value={form[k] as number} onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })} />
    </label>
  );
  const txt = (k: keyof typeof form, label: string) => (
    <label className="text-xs text-slate-400">
      {label}
      <input className="input mt-1" value={form[k] as string} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </label>
  );
  const save = async () => {
    const r = (await run({ type: 'updateSettings', settings: form })) as { ok: boolean };
    if (r.ok) {
      if (form.adminPassword !== secret) sessionStorage.setItem('one-admin-secret', form.adminPassword);
      setMsg('Saved');
      setTimeout(() => setMsg(''), 2000);
    }
  };
  const exportBackup = async () => {
    const r = await fetch('/api/state/export', { headers: { 'x-admin-password': secret } });
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `one-show-backup-${new Date().toISOString().slice(0, 16)}.json`;
    a.click();
  };
  const importBackup = async (f: File) => {
    const r = await fetch('/api/state/import', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': secret }, body: await f.text() });
    setMsg(r.ok ? 'Backup restored' : 'Import failed');
  };
  return (
    <div className="grid gap-4 p-4 lg:grid-cols-2">
      <div className="panel space-y-3">
        <div className="panel-title">Access</div>
        <div className="grid grid-cols-2 gap-3">
          {txt('adminPassword', 'Admin password')}
          {txt('hostPin', 'Host PIN')}

        </div>
        <div className="panel-title pt-2">Timers (seconds)</div>
        <div className="grid grid-cols-3 gap-3">
          {num('bombTimerSec', 'Bomb question default')}
          {num('tiebreakOptionsSec', 'Tie-breaker options')}
          {num('paperTimerSec', 'Paper round')}
          {num('lifelineTimerSec', 'Lifeline question default')}
          {num('friendSec', 'Meet a Friend')}
          {num('answerTimerSec', 'Answer after buzz (0 = none)')}
        </div>
        <div className="panel-title pt-2">Points & format</div>
        <div className="grid grid-cols-3 gap-3">
          {num('lifelineCorrect', 'Lifeline correct')}
          {num('lifelineWrong', 'Lifeline wrong')}
          {num('qualifierCount', 'Stage qualifiers')}
          {num('buzzerCorrect', 'Buzzer correct')}
          {num('buzzerWrong', 'Buzzer wrong')}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.showMalayalam} onChange={(e) => setForm({ ...form, showMalayalam: e.target.checked })} />
          Show Malayalam text on screens (off = English only)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.autoRevealFloor} onChange={(e) => setForm({ ...form, autoRevealFloor: e.target.checked })} />
          Floor rounds: auto-reveal the answer when the timer ends
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.showQuestionOnPlay} onChange={(e) => setForm({ ...form, showQuestionOnPlay: e.target.checked })} />
          Show question on contestant phones
        </label>
        <div className="flex items-center gap-3">
          <button className="btn-primary" onClick={save}>
            Save settings
          </button>
          <span className="text-sm text-win">{msg}</span>
        </div>
      </div>
      <div className="space-y-4">
        <JoinQr />
        <SoundsPanel s={s} run={run} secret={secret} />
        <div className="panel space-y-3">
          <div className="panel-title">Backup</div>
          <p className="text-sm text-slate-400">Export before the show and keep it on a USB stick. Import restores questions, teams, scores and settings.</p>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={exportBackup}>
              ⬇ Export JSON
            </button>
            <label className="btn-ghost cursor-pointer">
              ⬆ Import JSON
              <input type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
            </label>
          </div>
        </div>
        <div className="panel space-y-2 border-danger/40">
          <div className="panel-title text-danger">Danger zone</div>
          <p className="text-sm text-slate-400">Reset scores, lifelines, qualifiers and phase. Questions, team names and settings are kept.</p>
          <button className="btn-red" onClick={() => confirm('Reset the whole show? Scores and lifelines will be cleared.') && run({ type: 'resetShow' })}>
            Reset show
          </button>
        </div>
      </div>
    </div>
  );
}

export function JoinQr() {
  const [info, setInfo] = useState<{ url: string; qr: string } | null>(null);
  useEffect(() => {
    fetch('/api/join-info')
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => undefined);
  }, []);
  return (
    <div className="panel flex items-center gap-4">
      {info && <img src={info.qr} className="h-32 w-32 rounded-lg bg-white p-1" />}
      <div>
        <div className="panel-title">Contestant join</div>
        <div className="break-all font-mono text-sm text-stage-light">{info?.url ?? '…'}</div>
      </div>
    </div>
  );
}

// re-export so other pages can reuse the countdown text
export { useCountdown };

function SoundsPanel({ s, run, secret }: { s: ShowState; run: (c: AdminCommand) => Promise<{ ok?: boolean } | unknown>; secret: string }) {
  const sounds = s.settings.sounds ?? {};
  const [busy, setBusy] = useState<SfxCue | null>(null);
  const [err, setErr] = useState('');
  const save = (cue: SfxCue, url: string | null) => {
    const next = { ...sounds };
    if (url) next[cue] = url;
    else delete next[cue];
    return run({ type: 'updateSettings', settings: { sounds: next } });
  };
  const upload = async (cue: SfxCue, file: File) => {
    setBusy(cue);
    setErr('');
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch('/api/media', { method: 'POST', body: fd, headers: { 'x-admin-password': secret } });
    const j = await r.json().catch(() => ({ error: `Upload failed (${r.status})` }));
    setBusy(null);
    if (!r.ok) return setErr(j.error ?? 'Upload failed');
    if (j.type !== 'audio') return setErr('Pick an audio file (mp3, wav, m4a…)');
    await save(cue, j.url);
  };
  return (
    <div className="panel space-y-2">
      <div className="panel-title">Sounds</div>
      <p className="text-sm text-slate-400">Upload your own audio to replace a built-in sound on the stage screen. It plays from the start each time and stops when the next sound plays.</p>
      {err && <div className="text-sm text-danger">{err}</div>}
      {SFX_CUES.map((cue) => (
        <div key={cue} className="flex items-center gap-2 text-sm">
          <span className="w-44 shrink-0">{SFX_LABELS[cue]}</span>
          <span className={`flex-1 truncate text-xs ${sounds[cue] ? 'text-gold' : 'text-slate-500'}`}>{busy === cue ? 'Uploading…' : sounds[cue] ? decodeURIComponent(sounds[cue]!.split('/').pop() ?? '') : 'built-in'}</span>
          <button className="btn-ghost px-2 py-0.5 text-xs" title="Test" onClick={() => (unlockAudio(), playSfx(cue))}>▶</button>
          <label className="btn-ghost cursor-pointer px-2 py-0.5 text-xs">
            ⬆ Upload
            <input type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg" className="hidden" onChange={(e) => e.target.files?.[0] && upload(cue, e.target.files[0])} />
          </label>
          {sounds[cue] && (
            <button className="btn-ghost px-2 py-0.5 text-xs" title="Back to built-in" onClick={() => save(cue, null)}>✕</button>
          )}
        </div>
      ))}
    </div>
  );
}

/** ✓ / ✗ can be pressed once per answer; Correction takes the mark back. */
export function MarkButtons({ s, run, keys }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; keys?: boolean }) {
  const buzzer = s.phase === 'buzzer';
  const answering = buzzer ? s.buzzer.status === 'buzzed' ? s.teams.find((t) => t.id === s.buzzer.queue[s.buzzer.activeIndex]?.teamId) : undefined : s.teams.find((t) => t.id === s.hotSeatTeamId);
  const marked = !buzzer && !!s.currentQuestionId && s.markedQuestionId === s.currentQuestionId;
  const canMark = !!s.currentQuestionId && !!answering && !marked;
  const last = s.lastMark && s.lastMark.questionId === s.currentQuestionId ? s.lastMark : null;
  const lastTeam = last && s.teams.find((t) => t.id === last.teamId);
  return (
    <div className="space-y-2">
      <div className="text-xs text-slate-400">
        {canMark ? <>Answering: <b style={{ color: answering!.color }}>{answering!.name}</b></> : marked ? 'Marked for this question' : buzzer ? 'Waiting for a buzz' : 'No team on the hot seat'}
      </div>
      <div className="flex gap-2">
        <button className="btn-green flex-1 py-3 text-base disabled:opacity-30" disabled={!canMark} onClick={() => run({ type: 'markCorrect' })}>
          ✓ Correct {keys && <kbd className="opacity-60">C</kbd>}
        </button>
        <button className="btn-red flex-1 py-3 text-base disabled:opacity-30" disabled={!canMark} onClick={() => run({ type: 'markWrong' })}>
          ✗ Wrong {keys && <kbd className="opacity-60">W</kbd>}
        </button>
      </div>
      {last && (
        <div className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${last.result === 'correct' ? 'bg-win/20 text-emerald-300' : 'bg-danger/20 text-red-300'}`}>
          <span className="flex-1">
            {last.result === 'correct' ? '✓ Correct' : '✗ Wrong'}: <b>{lastTeam?.name}</b> ({last.points >= 0 ? '+' : ''}
            {last.points})
          </span>
          <button className="btn-ghost py-0.5 text-xs" onClick={() => confirm(`Take back "${last.result === 'correct' ? 'Correct' : 'Wrong'}" for ${lastTeam?.name}? Their score goes back to before.`) && run({ type: 'correctMark' })}>
            ↺ Correction
          </button>
        </div>
      )}
    </div>
  );
}

/** After the reveal of a question that has a follow-up clip (e.g. Q2 → Jesus Youth logo animation). */
export function AfterClipButton({ s, q, run }: { s: ShowState; q: Question; run: (c: AdminCommand) => Promise<unknown> }) {
  const clip = q.afterClip ? s.clips.find((c) => c.id === q.afterClip) : undefined;
  if (!clip) return null;
  const playing = s.playingClip?.id === clip.id;
  const ready = s.stage === 'revealed';
  return (
    <button
      className={`mt-2 w-full rounded-lg py-3 text-base font-bold ${playing ? 'bg-danger text-white' : ready ? 'animate-pulse bg-gold text-ink-900' : 'bg-ink-700 text-slate-400'}`}
      onClick={() => run(playing ? { type: 'stopClip' } : { type: 'playClip', id: clip.id })}
    >
      {playing ? `■ Stop ${clip.name}` : `🎬 ${ready ? 'Now play' : 'After reveal:'} ${clip.name}`}
    </button>
  );
}

/** Any number of points: add/subtract it, or set the score exactly. */
function CustomPoints({ t, run }: { t: Team; run: (c: AdminCommand) => Promise<unknown> }) {
  const [v, setV] = useState('');
  const n = Number(v);
  const okNum = v.trim() !== '' && Number.isFinite(n);
  const done = () => setV('');
  return (
    <span className="flex items-center gap-1">
      <input className="input w-14 px-1 py-0.5 text-center text-xs" type="number" placeholder="pts" value={v} onChange={(e) => setV(e.target.value)} />
      <button className="btn bg-stage/30 px-1.5 py-0.5 text-xs disabled:opacity-30" disabled={!okNum || n === 0} title="Add these points (use − for minus)" onClick={() => (run({ type: 'score', teamId: t.id, delta: n }), done())}>
        Add
      </button>
      <button className="btn bg-ink-600 px-1.5 py-0.5 text-xs disabled:opacity-30" disabled={!okNum} title="Set the score to exactly this number" onClick={() => confirm(`Set ${t.name}'s score to ${n}?`) && (run({ type: 'setScore', teamId: t.id, score: n }), done())}>
        Set =
      </button>
    </span>
  );
}
