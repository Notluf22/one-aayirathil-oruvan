import { useEffect, useState } from 'react';
import type { LifelineId, PublicState, Team } from '../../../shared/types';
import { PHASE_LABELS } from '../../../shared/types';
import { socket, useConnected, usePublicState } from '../lib/socket';
import { LifelineBadge, Logo, OptionsGrid, QuestionText, TimerRing } from '../components/Common';

const DEVICE_KEY = 'one-device-id';
const LOGIN_KEY = 'one-team-login';

function loadLogin(): { teamId: number; playerName: string; pin: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOGIN_KEY) ?? 'null');
    return v && typeof v.teamId === 'number' && typeof v.pin === 'string' ? v : null;
  } catch {
    return null;
  }
}

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export default function PlayPage() {
  const s = usePublicState();
  const connected = useConnected();
  const [teamId, setTeamId] = useState<number | null>(null);
  const [checking, setChecking] = useState(true);

  // re-attach this phone after reloads / network drops
  useEffect(() => {
    const resume = () =>
      socket.emit('play:resume', { deviceId: getDeviceId() }, (r: { ok: boolean; teamId?: number }) => {
        if (r.ok) {
          setTeamId(r.teamId!);
          setChecking(false);
          return;
        }
        // server restarted (devices are not kept): log back in silently with the saved team + PIN
        const saved = loadLogin();
        if (!saved) {
          setTeamId(null);
          setChecking(false);
          return;
        }
        socket.emit('play:join', { deviceId: getDeviceId(), ...saved }, (j: { ok: boolean }) => {
          if (!j.ok) localStorage.removeItem(LOGIN_KEY);
          setTeamId(j.ok ? saved.teamId : null);
          setChecking(false);
        });
      });
    if (socket.connected) resume();
    socket.on('connect', resume);
    const kicked = () => {
      localStorage.removeItem(LOGIN_KEY);
      setTeamId(null);
    };
    socket.on('play:kicked', kicked);
    return () => {
      socket.off('connect', resume);
      socket.off('play:kicked', kicked);
    };
  }, []);

  // keep screen awake during the show
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const req = async () => {
      try {
        lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null;
      } catch {
        /* not supported */
      }
    };
    void req();
    const vis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', vis);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      void lock?.release();
    };
  }, []);

  if (!s || checking) return <div className="stage-bg flex h-[100dvh] items-center justify-center text-slate-400">Connecting…</div>;
  const team = s.teams.find((t) => t.id === teamId);
  if (!team) return <Join s={s} onJoined={setTeamId} />;

  return (
    <div className="stage-bg flex h-[100dvh] flex-col overflow-hidden">
      <div className="flex items-center gap-3 border-b border-ink-600 bg-ink-950/80 px-4 py-2" style={{ borderTop: `4px solid ${team.color}` }}>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{team.name}</div>
          <div className="text-[11px] uppercase tracking-widest text-slate-400">{PHASE_LABELS[s.phase]}</div>
        </div>
        <div className="tabular text-3xl font-bold" style={{ color: team.color }}>
          {team.score}
        </div>
        <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-win' : 'animate-pulse bg-danger'}`} title={connected ? 'Connected' : 'Reconnecting'} />
      </div>
      <div className="flex flex-1 flex-col overflow-auto p-4">
        {s.phase === 'buzzer' ? <Buzzer s={s} team={team} /> : s.phase === 'lifeline' ? <Lifeline s={s} team={team} /> : <Waiting s={s} />}
      </div>
    </div>
  );
}

function Join({ s, onJoined }: { s: PublicState; onJoined: (id: number) => void }) {
  const [team, setTeam] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const join = () => {
    if (!team) return setErr('Pick your team');
    socket.emit('play:join', { deviceId: getDeviceId(), teamId: team, playerName: name, pin }, (r: { ok: boolean; error?: string; deviceId: string }) => {
      if (r.ok) {
        localStorage.setItem(DEVICE_KEY, r.deviceId);
        localStorage.setItem(LOGIN_KEY, JSON.stringify({ teamId: team, playerName: name, pin }));
        onJoined(team);
      } else setErr(r.error ?? 'Could not join');
    });
  };
  return (
    <div className="stage-bg min-h-[100dvh] px-5 py-6">
      <Logo className="mx-auto mb-4 w-64" />
      <div className="mb-3 text-center text-sm uppercase tracking-[0.3em] text-gold">Contestant join</div>
      <div className="grid grid-cols-2 gap-3">
        {s.teams.map((t) => {
          const n = s.devices.filter((d) => d.teamId === t.id && d.connected).length;
          return (
            <button
              key={t.id}
              disabled={n >= 2}
              onClick={() => setTeam(t.id)}
              className={`glass relative overflow-hidden rounded-xl p-3 text-left transition disabled:opacity-40 ${team === t.id ? 'ring-2' : ''}`}
              style={team === t.id ? { boxShadow: `0 0 0 2px ${t.color}, 0 0 30px -5px ${t.color}` } : {}}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={{ background: t.color }} />
              <div className="font-bold">{t.name}</div>
              <div className="truncate text-xs text-slate-400">{t.players.filter(Boolean).join(' & ') || '\u00a0'}</div>
              <div className="text-xs text-slate-500">{n}/2 phones</div>
            </button>
          );
        })}
      </div>
      <input className="input mt-4 py-3 text-base" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="input tabular mt-3 py-3 text-center text-2xl tracking-[0.3em]" placeholder="Team PIN" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      {err && <div className="mt-2 text-center text-sm text-danger">{err}</div>}
      <button className="btn-gold mt-4 w-full py-4 text-lg" onClick={join}>
        Join
      </button>
    </div>
  );
}

function Waiting({ s }: { s: PublicState }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Logo className="w-56 opacity-80" />
      <div className="mt-4 text-lg text-slate-300">{s.phase === 'results' ? 'Thank you for playing!' : "You're logged in."}</div>
      <div className="text-sm text-slate-500">{s.phase === 'results' ? '' : 'This screen comes alive in the Lifeline and Buzzer rounds.'}</div>
    </div>
  );
}

function Watching({ s }: { s: PublicState }) {
  const q = s.question;
  if (!q || !s.showQuestionOnPlay || s.stage === 'hidden') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Logo className="w-56 opacity-80" />
        <div className="mt-4 text-slate-400">{s.phase === 'results' ? 'Thank you for playing!' : 'Watch the stage screen'}</div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {s.timer && (
        <div className="flex justify-center">
          <TimerRing timer={s.timer} size={90} />
        </div>
      )}
      <QuestionText q={q} />
      {q.options && <OptionsGrid options={q.options} optionsMl={q.optionsMl} images={q.optionImages} answer={q.answer} locked={s.lockedOption} />}
      {q.answerText && <div className="text-center text-emerald-300">{q.answerText}</div>}
    </div>
  );
}

function Lifeline({ s, team }: { s: PublicState; team: Team }) {
  const onSeat = s.hotSeatTeamId === team.id;
  const hot = s.teams.find((t) => t.id === s.hotSeatTeamId);
  const [err, setErr] = useState('');
  const request = (k: LifelineId) =>
    socket.emit('play:lifeline', k, (r: { ok: boolean; error?: string }) => {
      setErr(r.ok ? '' : (r.error ?? 'Not available'));
    });
  return (
    <div className="space-y-4">
      {onSeat ? (
        <div className="glow-gold rounded-2xl border border-gold bg-gold/10 p-4 text-center font-display text-xl font-black text-gold">YOU ARE ON THE HOT SEAT</div>
      ) : (
        <div className="rounded-xl bg-ink-700 p-3 text-center text-slate-300">
          Hot seat: <b style={{ color: hot?.color }}>{hot?.name ?? '—'}</b>
        </div>
      )}
      {onSeat && (
        <div className="grid grid-cols-2 gap-3">
          {(['poll', 'friend'] as const).map((k) => {
            const st = team.lifelines[k];
            return (
              <button key={k} disabled={st !== 'available'} onClick={() => request(k)} className="glass flex flex-col items-center gap-2 rounded-2xl p-4 disabled:opacity-60">
                <div className="text-4xl">{k === 'poll' ? '✋' : '🤝'}</div>
                <div className="font-bold">{k === 'poll' ? 'Audience Poll' : 'Meet a Friend'}</div>
                <LifelineBadge kind={k} status={st} />
                <div className="text-[11px] uppercase tracking-widest text-slate-400">{st === 'available' ? 'Tap to request' : st === 'requested' ? 'Waiting for host…' : st}</div>
              </button>
            );
          })}
        </div>
      )}
      {err && <div className="text-center text-sm text-danger">{err}</div>}
      <Watching s={s} />
    </div>
  );
}

function Buzzer({ s, team }: { s: PublicState; team: Team }) {
  const b = s.buzzer;
  const myIdx = b.queue.findIndex((e) => e.teamId === team.id);
  const mine = myIdx >= 0 ? b.queue[myIdx] : null;
  const answering = b.status === 'buzzed' && b.activeIndex === myIdx;
  const winner = b.queue[b.activeIndex];
  const canBuzz = b.status !== 'locked' && !team.lockedOut && !mine;

  let mood = 'bg-ink-800';
  let title = 'Get ready…';
  let sub = 'Buzzer is locked';
  if (team.lockedOut) {
    mood = 'bg-red-950';
    title = 'LOCKED OUT';
    sub = 'Wait for the next question';
  } else if (answering) {
    mood = 'bg-gradient-to-b from-gold/40 to-ink-900';
    title = myIdx === 0 ? "YOU'RE FIRST!" : 'YOUR TURN!';
    sub = 'Answer now!';
  } else if (mine) {
    mood = 'bg-red-950/70';
    const diff = winner ? ((mine.deltaMs - b.queue[0].deltaMs) / 1000).toFixed(2) : '0';
    title = `#${myIdx + 1} in queue`;
    sub = `${s.teams.find((t) => t.id === b.queue[0]?.teamId)?.name} was faster by ${diff}s`;
  } else if (b.status === 'armed') {
    mood = 'bg-gradient-to-b from-emerald-700/40 to-ink-900';
    title = 'BUZZ!';
    sub = 'Buzzer is live';
  } else if (b.status === 'buzzed') {
    mood = 'bg-ink-800';
    title = `${s.teams.find((t) => t.id === winner?.teamId)?.name ?? ''} buzzed`;
    sub = 'Hold on…';
  }

  const press = () => {
    if (!canBuzz) return;
    navigator.vibrate?.(60);
    socket.emit('play:buzz', () => undefined);
  };

  return (
    <div className={`-m-4 flex flex-1 flex-col items-center justify-center gap-6 p-4 transition-colors duration-300 ${mood}`}>
      <div className="text-center">
        <div className="font-display text-3xl font-black">{title}</div>
        <div className="text-slate-300">{sub}</div>
      </div>
      <button
        onPointerDown={press}
        disabled={!canBuzz}
        className={`flex select-none items-center justify-center rounded-full font-display text-5xl font-black transition active:scale-95 ${
          canBuzz ? 'glow-gold bg-gradient-to-b from-emerald-400 to-emerald-700 text-white shadow-[0_0_80px_rgba(16,185,129,.7)]' : answering ? 'bg-gradient-to-b from-gold-light to-gold text-ink-900 shadow-[0_0_80px_rgba(245,184,46,.7)]' : 'bg-ink-600 text-slate-500'
        }`}
        style={{ width: 'min(72vw, 320px)', height: 'min(72vw, 320px)', touchAction: 'manipulation' }}
      >
        BUZZ
      </button>
      {s.timer && answering && <TimerRing timer={s.timer} size={90} />}
    </div>
  );
}
