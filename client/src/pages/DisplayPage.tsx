import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PublicState, SfxCue } from '../../../shared/types';
import { OPTION_KEYS, PHASE_LABELS } from '../../../shared/types';
import { serverNow, socket, usePublicState, useSfx } from '../lib/socket';
import { audioReady, playSfx, setSoundOverrides, unlockAudio } from '../lib/sfx';
import { BombTimer, Logo, Media, OptionsGrid, QuestionText, TeamStrip, TimerRing } from '../components/Common';
import { fmt, useCountdown } from '../lib/useCountdown';

const ROUND_INFO: Record<string, { en: string; ml: string }> = {
  bomb: { en: 'Read the question. Stand on your answer. Wrong spot — you’re out!', ml: 'ശരിയെന്ന് തോന്നുന്ന ഉത്തരത്തിന്റെ സ്ഥാനത്ത് നിൽക്കുക' },
  tiebreak: { en: 'Options first — then the question. Choose fast!', ml: 'ആദ്യം ഓപ്ഷനുകൾ, പിന്നെ ചോദ്യം' },
  paper: { en: 'Write your answer on paper. The first 12 correct go on stage!', ml: 'ആദ്യം ശരിയുത്തരം എഴുതുന്ന 12 പേർ വേദിയിലേക്ക്' },
  lifeline: { en: '12 questions • Audience Poll • Meet a Friend', ml: 'ലൈഫ്‌ലൈൻ റൗണ്ട്' },
  buzzer: { en: 'Fastest finger wins. +10 right • −5 wrong', ml: 'ബസർ റൗണ്ട്' },
};

export default function DisplayPage() {
  const s = usePublicState();
  const [audioOn, setAudioOn] = useState(audioReady());

  const onSfx = useCallback((c: SfxCue) => playSfx(c), []);
  useSfx(onSfx);
  useEffect(() => setSoundOverrides(s?.sounds), [s?.sounds]);
  useBombMusic(s);

  useEffect(() => {
    const unlock = () => setAudioOn(unlockAudio());
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  if (!s) return <div className="stage-bg flex h-screen items-center justify-center text-slate-400">Connecting…</div>;

  const onstage = s.phase === 'lifeline' || s.phase === 'buzzer';

  return (
    <div className="stage-bg relative h-screen w-screen overflow-hidden" onDoubleClick={() => document.documentElement.requestFullscreen?.()}>
      <div className="beam" style={{ left: '8%' }} />
      <div className="beam" style={{ right: '8%', animationDelay: '-4s' }} />

      {s.phase !== 'standby' && s.phase !== 'results' && <Header s={s} />}

      <div className={`absolute inset-x-0 ${s.phase === 'standby' || s.phase === 'results' ? 'inset-y-0' : 'top-[9vh]'} ${onstage ? 'bottom-[17vh]' : 'bottom-0'} flex flex-col px-[4vw]`}>
        <Main s={s} />
      </div>

      {onstage && (
        <div className="absolute inset-x-[2vw] bottom-[2vh] h-[14vh]">
          <TeamStrip showScores={false} teams={s.teams} hotSeatTeamId={s.phase === 'lifeline' ? s.hotSeatTeamId : null} activeTeamId={s.buzzer.status === 'buzzed' ? s.buzzer.queue[s.buzzer.activeIndex]?.teamId : null} />
        </div>
      )}

      <Overlay s={s} />
      <ClipOverlay s={s} />

      {!audioOn && (
        <button className="absolute bottom-3 right-3 rounded-full bg-ink-700/80 px-3 py-1 text-xs text-slate-300" onClick={() => setAudioOn(unlockAudio())}>
          🔈 Click to enable stage sound
        </button>
      )}
    </div>
  );
}

function Header({ s }: { s: PublicState }) {
  return (
    <div className="absolute inset-x-0 top-0 z-10 flex h-[9vh] items-center justify-between px-[3vw]">
      <Logo className="h-[7vh]" />
      <div className="rounded-full border border-gold/50 bg-ink-900/70 px-6 py-1.5 font-display text-[1.3vw] font-bold tracking-[0.25em] text-gold">
        {PHASE_LABELS[s.phase].toUpperCase()}
      </div>
      <div className="w-[12vw] text-right font-display text-[1.2vw] tracking-widest text-stage-light">
        {s.question && s.questionTotal > 0 ? `Q ${s.questionNumber} / ${s.questionTotal}` : ''}
      </div>
    </div>
  );
}

const onstagePhase = (s: PublicState) => s.phase === 'lifeline' || s.phase === 'buzzer';

// the bomb round has its own countdown track, which carries the ticking
const BOMB_MUSIC = '/show-media/bomb-timer.mp3';
const bombTick = (_sec: number) => undefined;

/** Plays the bomb countdown track in step with the 30s question timer; stops on pause, time-up or reveal. */
function useBombMusic(s: PublicState | null) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const t = s?.timer;
  const on = !!s && s.phase === 'bomb' && t?.kind === 'question' && t.running && s.stage !== 'revealed';
  useEffect(() => {
    if (!ref.current) {
      ref.current = new Audio(BOMB_MUSIC);
      ref.current.preload = 'auto';
    }
    const a = ref.current;
    if (on && t?.endsAt) {
      const elapsed = (t.durationMs - (t.endsAt - serverNow())) / 1000;
      a.currentTime = Math.max(0, elapsed);
      void a.play().catch(() => undefined);
    } else a.pause();
  }, [on, t?.endsAt, t?.durationMs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => ref.current?.pause(), []);
}

function Main({ s }: { s: PublicState }) {
  if (s.phase === 'standby') return <Standby title />;
  if (s.phase === 'results') return <Podium s={s} />;

  const q = s.question;
  if (!q) {
    const info = ROUND_INFO[s.phase];
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="pop font-display text-[6vw] font-black leading-none blue-text">{PHASE_LABELS[s.phase]}</div>
        <div className="gold-line my-6 w-[40vw]" />
        {info && (
          <>
            <div className="fade-up text-[1.8vw] text-slate-200">{info.en}</div>
            {s.showMalayalam && <div className="ml fade-up mt-2 text-[1.5vw] text-slate-400">{info.ml}</div>}
          </>
        )}
      </div>
    );
  }

  if (s.stage === 'hidden') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="pop font-display text-[3vw] tracking-[0.3em] text-slate-400">QUESTION</div>
        <div className="pop font-display text-[12vw] font-black leading-none gold-text">{s.questionNumber || ''}</div>
        {s.phase === 'lifeline' && s.hotSeatTeamId && (
          <div className="mt-4 text-[2vw] text-slate-200">
            Hot seat: <b>{s.teams.find((t) => t.id === s.hotSeatTeamId)?.name}</b>
          </div>
        )}
      </div>
    );
  }

  const isBomb = s.phase === 'bomb';
  const timerEl = isBomb ? <BombTimer timer={s.timer?.kind === 'question' ? s.timer : null} size={Math.round(window.innerHeight * 0.22)} onSecond={bombTick} /> : s.timer && s.overlay === 'none' && !(onstagePhase(s) && s.timer.kind === 'question') ? <TimerRing timer={s.timer} size={Math.round(window.innerHeight * 0.15)} /> : null;

  return (
    <FitBox deps={[q.id, s.stage, q.text, q.answerText]}>
      <div className="flex items-center gap-[3vw]">
        <div className="flex-1">
          {q.text ? (
            <QuestionText q={q} big />
          ) : (
            <div className="pulse-red text-center font-display text-[2.5vw] tracking-[0.3em] text-stage-light">OPTIONS FIRST… QUESTION COMING</div>
          )}
        </div>
        {timerEl && <div className="shrink-0">{timerEl}</div>}
      </div>
      {q.media && q.media.type !== 'audio' && (
        <div className="flex h-[34vh] min-h-0 shrink-0 justify-center">
          <Media media={q.media} control={s.media} />
        </div>
      )}
      {q.media?.type === 'audio' && <Media media={q.media} control={s.media} />}
      {q.options && <OptionsGrid options={q.options} optionsMl={q.optionsMl} images={q.optionImages} answer={q.answer} locked={s.lockedOption} big />}
      {q.openEnded && q.answerText && (
        <div className="pop mx-auto rounded-2xl border-2 border-win bg-emerald-900/40 px-10 py-5 text-center text-[2.4vw] font-bold text-emerald-200 shadow-[0_0_50px_-5px_rgba(16,185,129,.7)]">
          {q.answerText}
        </div>
      )}
      {q.options && q.answerText && <div className="fade-up text-center text-[calc(1.4vw*var(--fs,1))] text-emerald-200">{q.answerText}</div>}
    </FitBox>
  );
}

/** Shrinks its text (via --fs) until long bilingual questions fit the screen. */
function FitBox({ children, deps }: { children: React.ReactNode; deps: unknown[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fs, setFs] = useState(1);
  useLayoutEffect(() => setFs(1), deps); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.scrollHeight > el.clientHeight + 2 && fs > 0.45) setFs((f) => Math.round((f - 0.05) * 100) / 100);
  });
  useEffect(() => {
    const onResize = () => setFs(1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col justify-center gap-[calc(3vh*var(--fs,1))] overflow-hidden py-[2vh]" style={{ ['--fs' as string]: fs }}>
      {children}
    </div>
  );
}

function Standby({ title }: { title?: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center">
      <Logo className="pop w-[58vw] drop-shadow-[0_0_60px_rgba(46,139,255,.5)]" />
      {title && (
        <>
          <div className="gold-line my-6 w-[36vw]" />
          <div className="fade-up font-display text-[1.6vw] tracking-[0.4em] text-gold">JESUS YOUTH KERALA • GRAND FINALE</div>
        </>
      )}
    </div>
  );
}

function Podium({ s }: { s: PublicState }) {
  const ranked = [...s.teams].sort((a, b) => b.score - a.score);
  const [first, second, third] = ranked;
  const col = (t: (typeof ranked)[number] | undefined, place: number, h: string, medal: string) =>
    t && (
      <div className="flex w-[22vw] flex-col items-center">
        <div className="text-[4vw]">{medal}</div>
        <div className="text-center text-[2vw] font-bold">{t.name}</div>
        <div className="text-center text-[1.1vw] text-slate-300">{t.players.filter(Boolean).join(' & ')}</div>
        <div className="tabular mb-2 text-[2.6vw] font-bold" style={{ color: t.color }}>
          {t.score}
        </div>
        <div
          className={`pop flex w-full items-start justify-center rounded-t-2xl pt-4 font-display text-[5vw] font-black ${place === 1 ? 'bg-gradient-to-b from-gold-light to-gold text-ink-900' : 'glass text-slate-300'}`}
          style={{ height: h }}
        >
          {place}
        </div>
      </div>
    );
  return (
    <div className="flex flex-1 flex-col items-center justify-end pb-[4vh]">
      <Logo className="mb-2 h-[12vh]" />
      <div className="mb-4 font-display text-[3.4vw] font-black gold-text">{first ? `${first.name} — Aayirathil Oruvan!` : 'Results'}</div>
      <div className="flex items-end gap-[1.5vw]">
        {col(second, 2, '18vh', '🥈')}
        {col(first, 1, '28vh', '🏆')}
        {col(third, 3, '12vh', '🥉')}
      </div>
      <div className="mt-4 flex gap-6 text-[1.3vw] text-slate-400">
        {ranked.slice(3).map((t, i) => (
          <span key={t.id}>
            {i + 4}. {t.name} <span className="tabular">{t.score}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function FullTimer({ s, size }: { s: PublicState; size: number }) {
  const ms = useCountdown(s.timer);
  const urgent = ms <= 10_000;
  return (
    <div className="flex flex-col items-center">
      <TimerRing timer={s.timer} size={size} />
      <div className={`tabular mt-2 text-[2vw] ${urgent ? 'text-danger' : 'text-slate-400'}`}>{fmt(ms)}</div>
    </div>
  );
}

function Overlay({ s }: { s: PublicState }) {
  if (s.overlay === 'none' || s.overlay === 'podium' || s.overlay === 'elimination') return null;
  const hot = s.teams.find((t) => t.id === s.hotSeatTeamId);
  const shell = (children: React.ReactNode) => <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink-950/85 backdrop-blur-sm">{children}</div>;

  if (s.overlay === 'buzz') {
    const e = s.buzzer.queue[s.buzzer.activeIndex];
    const t = s.teams.find((x) => x.id === e?.teamId);
    if (!e || !t) return null;
    const others = s.buzzer.queue.filter((_, i) => i !== s.buzzer.activeIndex);
    return shell(
      <div className="pop flex flex-col items-center text-center">
        <div className="mb-2 font-display text-[2vw] tracking-[0.4em] text-slate-300">BUZZED!</div>
        <div className="rounded-3xl px-16 py-8 font-display text-[6vw] font-black text-ink-900" style={{ background: t.color, boxShadow: `0 0 120px ${t.color}` }}>
          {t.name}
        </div>
        <div className="mt-4 text-[2.4vw] font-semibold">{e.playerName}</div>
        <div className="mt-6">
          <TimerRing timer={s.timer} size={Math.round(window.innerHeight * 0.16)} />
        </div>
        {others.length > 0 && (
          <div className="mt-6 flex gap-6 text-[1.3vw] text-slate-400">
            {others.map((o) => (
              <span key={o.teamId} className={o.passed ? 'line-through opacity-50' : ''}>
                {s.teams.find((x) => x.id === o.teamId)?.name} <span className="tabular">+{((o.deltaMs - e.deltaMs) / 1000).toFixed(2)}s</span>
              </span>
            ))}
          </div>
        )}
      </div>,
    );
  }

  if (s.overlay === 'poll') {
    const q = s.question;
    return shell(
      <div className="pop flex w-[80vw] flex-col items-center">
        <div className="font-display text-[1.6vw] tracking-[0.4em] text-gold">LIFELINE</div>
        <div className="font-display text-[4.5vw] font-black blue-text">✋ AUDIENCE POLL</div>
        {hot && <div className="mb-4 text-[1.6vw] text-slate-300">for {hot.name}</div>}
        {s.poll.showChart ? (
          <div className="flex h-[40vh] w-full items-end justify-center gap-[4vw]">
            {OPTION_KEYS.map((k) => (
              <div key={k} className="flex h-full w-[10vw] flex-col items-center justify-end">
                <div className="tabular mb-2 text-[2.4vw] font-bold">{s.poll.pct[k]}%</div>
                <div className="w-full rounded-t-xl bg-gradient-to-t from-stage-deep to-stage-light transition-all duration-1000" style={{ height: `${Math.max(2, s.poll.pct[k])}%` }} />
                <div className="mt-2 font-display text-[3vw] font-black text-gold">{k}</div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="mb-6 text-[2vw] text-slate-200">Audience — raise your hands for your answer!</div>
            {q?.options && (
              <div className="w-full">
                <OptionsGrid options={q.options} optionsMl={q.optionsMl} images={q.optionImages} locked={s.lockedOption} big />
              </div>
            )}
          </>
        )}
      </div>,
    );
  }

  if (s.overlay === 'friend') {
    return shell(
      <div className="pop flex flex-col items-center">
        <div className="font-display text-[1.6vw] tracking-[0.4em] text-gold">LIFELINE</div>
        <div className="font-display text-[4.5vw] font-black blue-text">🤝 MEET A FRIEND</div>
        {hot && <div className="mb-6 text-[1.6vw] text-slate-300">{hot.name} is meeting a friend in the audience</div>}
        <TimerRing timer={s.timer} size={Math.round(window.innerHeight * 0.42)} />
      </div>,
    );
  }

  if (s.overlay === 'scores') {
    const ranked = [...s.teams].sort((a, b) => b.score - a.score);
    const max = Math.max(1, ...ranked.map((t) => t.score));
    return shell(
      <div className="pop flex w-[70vw] flex-col items-center">
        <div className="font-display text-[4vw] font-black gold-text">SCOREBOARD</div>
        <div className="gold-line my-4 w-[40vw]" />
        <div className="w-full space-y-3">
          {ranked.map((t, i) => (
            <div key={t.id} className="glass fade-up flex items-center gap-4 rounded-2xl px-6 py-3" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="w-[3vw] font-display text-[2.4vw] font-black text-gold">{i + 1}</div>
              <div className="w-[22vw]">
                <div className="text-[1.8vw] font-bold">{t.name}</div>
                <div className="text-[1vw] text-slate-400">{t.players.filter(Boolean).join(' & ')}</div>
              </div>
              <div className="h-[2.4vh] flex-1 overflow-hidden rounded-full bg-ink-700">
                <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${Math.max(2, (t.score / max) * 100)}%`, background: t.color }} />
              </div>
              <div className="tabular w-[7vw] text-right text-[2.6vw] font-bold" style={{ color: t.color }}>
                {t.score}
              </div>
            </div>
          ))}
        </div>
      </div>,
    );
  }

  if (s.overlay === 'qualifiers') {
    return shell(
      <div className="pop flex w-[86vw] flex-col items-center">
        <div className="font-display text-[3.6vw] font-black gold-text">ON TO THE STAGE!</div>
        <div className="gold-line my-4 w-[40vw]" />
        <div className="grid w-full grid-cols-4 gap-4">
          {s.qualifiers.map((n, i) => (
            <div key={i} className="glass fade-up rounded-xl px-4 py-3 text-center text-[1.6vw] font-semibold" style={{ animationDelay: `${i * 0.12}s` }}>
              <span className="mr-2 text-gold">{i + 1}.</span>
              {n}
            </div>
          ))}
        </div>
      </div>,
    );
  }
  return null;
}

/** Full-screen stage clip: logo animation, stings, images. Closes itself when a video/audio ends. */
function ClipOverlay({ s }: { s: PublicState }) {
  const c = s.playingClip;
  if (!c) return null;
  const ended = () => socket.emit('display:clipEnded', c.nonce);
  return (
    <div key={c.nonce} className="absolute inset-0 z-40 flex items-center justify-center bg-black">
      {c.type === 'video' && <video src={c.url} autoPlay playsInline onEnded={ended} className="h-full w-full object-contain" />}
      {c.type === 'image' && <img src={c.url} className="pop max-h-full max-w-full object-contain" />}
      {c.type === 'audio' && (
        <>
          <Logo className="pop w-[50vw]" />
          <audio src={c.url} autoPlay onEnded={ended} />
        </>
      )}
    </div>
  );
}
