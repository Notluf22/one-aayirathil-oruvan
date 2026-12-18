import type { ShowState } from '../../../shared/types';
import { OPTION_KEYS, PHASE_LABELS } from '../../../shared/types';
import { useFullState } from '../lib/socket';
import { LifelineBadge, Logo, TimerRing } from '../components/Common';
import { LoginGate, useStaffLogin } from './AdminPage';

/** Host teleprompter: everything the presenter needs, nothing to click by mistake. */
export default function HostPage() {
  const { secret, login, error } = useStaffLogin('host');
  const s = useFullState();
  if (!secret) return <LoginGate title="HOST VIEW" onLogin={login} error={error} />;
  if (!s) return <div className="flex h-screen items-center justify-center text-slate-400">Loading…</div>;
  return <Host s={s} />;
}

function Host({ s }: { s: ShowState }) {
  const q = s.questions.find((x) => x.id === s.currentQuestionId);
  const bankList = q ? s.questions.filter((x) => x.bank === q.bank).sort((a, b) => a.order - b.order) : [];
  const idx = q ? bankList.findIndex((x) => x.id === q.id) : -1;
  const next = idx >= 0 ? bankList[idx + 1] : null;
  const hot = s.teams.find((t) => t.id === s.hotSeatTeamId);
  const buzz = s.buzzer.status === 'buzzed' ? s.buzzer.queue[s.buzzer.activeIndex] : null;
  const buzzTeam = buzz && s.teams.find((t) => t.id === buzz.teamId);
  const onstage = s.phase === 'lifeline' || s.phase === 'buzzer' || s.phase === 'results';

  return (
    <div className="stage-bg min-h-screen p-4 text-slate-100">
      <div className="mb-4 flex items-center gap-4">
        <Logo className="h-12" />
        <div className="rounded-full border border-gold/60 px-4 py-1 font-display font-bold tracking-widest text-gold">{PHASE_LABELS[s.phase]}</div>
        {q && <div className="text-slate-400">Q {idx + 1} / {bankList.length} · {q.label}</div>}
        <div className="ml-auto rounded bg-ink-700 px-2 py-1 text-xs uppercase tracking-widest text-slate-400">screen: {s.stage}{s.overlay !== 'none' ? ` · ${s.overlay}` : ''}</div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          {buzzTeam && (
            <div className="pop rounded-2xl p-4 text-center text-3xl font-black text-ink-900" style={{ background: buzzTeam.color }}>
              {buzzTeam.name} buzzed — {buzz!.playerName}
            </div>
          )}
          {s.phase === 'lifeline' && hot && (
            <div className="glass rounded-2xl p-3 text-xl">
              🔥 Hot seat: <b style={{ color: hot.color }}>{hot.name}</b> <span className="text-slate-400">({hot.players.filter(Boolean).join(' & ')})</span>
              <span className="ml-3 inline-flex gap-2 align-middle">
                <LifelineBadge kind="poll" status={hot.lifelines.poll} />
                <LifelineBadge kind="friend" status={hot.lifelines.friend} />
              </span>
            </div>
          )}
          <div className="glass rounded-2xl p-6">
            {q ? (
              <>
                <div className="text-3xl font-bold leading-snug">{q.text}</div>
                {q.textMl && <div className="ml mt-2 text-2xl text-slate-300">{q.textMl}</div>}
                {q.options && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {OPTION_KEYS.map((k) => (
                      <div key={k} className={`rounded-xl px-4 py-3 text-xl ${q.answer === k ? 'bg-win/25 font-bold text-emerald-200 ring-2 ring-win' : 'bg-ink-700'}`}>
                        <span className="mr-2 font-display text-gold">{k}</span>
                        {q.options![k]}
                        {q.optionsMl && <div className="ml text-base text-slate-400">{q.optionsMl[k]}</div>}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 rounded-xl bg-win/15 px-4 py-3 text-2xl font-bold text-emerald-300">
                  ✓ {q.answer ? `${q.answer}. ${q.options?.[q.answer]}` : ''} {q.answerText ?? ''}
                </div>
                {q.hostNotes && <div className="mt-3 rounded-xl bg-stage/15 px-4 py-3 text-xl text-stage-light">🎤 {q.hostNotes}</div>}
                {q.cueNotes && <div className="mt-2 rounded-xl bg-gold/10 px-4 py-2 text-base text-gold">🎬 {q.cueNotes}</div>}
              </>
            ) : (
              <div className="py-10 text-center text-2xl text-slate-400">No question on screen</div>
            )}
          </div>
          {next && (
            <div className="rounded-xl border border-ink-600 p-3 text-slate-400">
              <span className="text-xs uppercase tracking-widest">Up next · {next.label}</span>
              <div className="text-lg">{next.text}</div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="glass flex justify-center rounded-2xl p-4">
            {s.timer ? <TimerRing timer={s.timer} size={200} /> : <div className="py-16 text-slate-500">No timer</div>}
          </div>
          {onstage && (
            <div className="glass space-y-2 rounded-2xl p-4">
              {[...s.teams]
                .sort((a, b) => b.score - a.score)
                .map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                    <span className="h-6 w-1.5 rounded" style={{ background: t.color }} />
                    <span className="flex-1 font-semibold">{t.name}</span>
                    <LifelineBadge kind="poll" status={t.lifelines.poll} small />
                    <LifelineBadge kind="friend" status={t.lifelines.friend} small />
                    <span className="tabular w-12 text-right text-xl font-bold">{t.score}</span>
                  </div>
                ))}
            </div>
          )}
          {s.phase === 'paper' && s.qualifiers.length > 0 && (
            <div className="glass rounded-2xl p-4">
              <div className="mb-2 text-xs uppercase tracking-widest text-gold">Qualifiers</div>
              <ol className="list-decimal pl-5">{s.qualifiers.map((n, i) => <li key={i}>{n}</li>)}</ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
