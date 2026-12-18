import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileAudio,
  FileImage,
  FileVideo,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { Question, SfxCue } from '@shared/types';
import { soundEngine } from '../../lib/soundEngine';

interface StageAudioSectionProps {
  questions: Question[];
}

interface SfxMatrixRow {
  cue: SfxCue;
  name: string;
  triggerType: 'Auto + Manual' | 'Manual Only';
  triggerRule: string;
  stageRole: string;
  isLoop?: boolean;
}

const SFX_MATRIX: SfxMatrixRow[] = [
  {
    cue: 'buzzer',
    name: 'Buzzer Ding',
    triggerType: 'Auto + Manual',
    triggerRule: 'Auto on 1st Buzz & Pass-to-2nd • Manual Soundboard',
    stageRole: 'Bright broadcast horn chord locking in fastest buzzing team',
  },
  {
    cue: 'correct',
    name: 'Correct Chime',
    triggerType: 'Auto + Manual',
    triggerRule: 'Auto on Mark Correct (C) • Manual Soundboard',
    stageRole: 'Rising C-major arpeggio chime celebrating a right answer',
  },
  {
    cue: 'wrong',
    name: 'Wrong Buzzer',
    triggerType: 'Auto + Manual',
    triggerRule: 'Auto on Mark Wrong (W) • Manual Soundboard',
    stageRole: 'Two-tone low broadcast buzzer for incorrect answer / lockout',
  },
  {
    cue: 'tick',
    name: 'Countdown Tick (Last 5s)',
    triggerType: 'Auto + Manual',
    triggerRule: 'Auto every second at 5, 4, 3, 2, 1s remaining',
    stageRole: 'Crisp studio clock pulse signaling final 5 seconds of timer',
  },
  {
    cue: 'suspense_start',
    name: 'Suspense Loop',
    triggerType: 'Manual Only',
    triggerRule: 'Manual Start/Stop toggle in Admin Soundboard',
    stageRole: 'Continuous D2/A2 cinematic tension bed + heartbeat pulse',
    isLoop: true,
  },
  {
    cue: 'lifeline',
    name: 'Lifeline Activated Whoosh',
    triggerType: 'Auto + Manual',
    triggerRule: 'Auto on Audience Poll / Meet a Friend approval',
    stageRole: 'Shimmering Dmaj9 broadcast stinger for lifeline takeover',
  },
  {
    cue: 'fanfare',
    name: 'Victory Fanfare',
    triggerType: 'Manual Only',
    triggerRule: 'Manual trigger on Results / Podium champion reveal',
    stageRole: 'Triumphant Grand Finale chord progression for winners',
  },
];

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'audio_routing',
    title: 'Audio Routing (Single Output — No Double-Echo)',
    detail:
      'Route stage PA from EITHER /display (HDMI audio) OR /admin (mixer line-out). Keep the other browser muted to avoid echo.',
  },
  {
    id: 'audiocontext_unlock',
    title: 'Browser AudioContext Unlocked on Stage Display',
    detail:
      'Click the top-right "Stage SFX: Muted — Click to Enable" pill on /display once before doors open so Chrome permits autoplay SFX.',
  },
  {
    id: 'media_audition',
    title: 'Uploaded Audio / Video Media Auditioned',
    detail:
      'Test every question with attached image, audio, or video media below and verify Play / Pause / Restart / Mute sync on /display.',
  },
  {
    id: 'mic_gain_balance',
    title: 'Stage Mics vs SFX Gain Balance Checked',
    detail:
      'Balance Host microphone + 6 Team table mics against Web Audio SFX gain (recommended master browser SFX at 70–80%).',
  },
  {
    id: 'contestant_phones',
    title: 'Contestant Phones Pre-Show Check (Teams 1–6)',
    detail:
      'Confirm Do Not Disturb ON, screen auto-lock set to 5–10 min, max 2 phones per team joined on /play, and local tap click verified.',
  },
];

const CHECKLIST_STORAGE_KEY = 'one_quiz_av_preshow_checklist_v1';

export function StageAudioSection({ questions }: StageAudioSectionProps) {
  const [volume, setVolume] = useState<number>(() => soundEngine.getVolume());
  const [muted, setMuted] = useState<boolean>(() => !soundEngine.isEnabled());
  const [suspensePlaying, setSuspensePlaying] = useState(false);

  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHECKLIST_STORAGE_KEY,
        JSON.stringify(checkedMap)
      );
    } catch {
      // ignore storage errors
    }
  }, [checkedMap]);

  useEffect(() => {
    return () => {
      soundEngine.stopSuspense();
    };
  }, []);

  const stats = useMemo(() => {
    let lifeline = 0;
    let buzzer = 0;
    let tiebreaker = 0;
    let withCueNotes = 0;
    let mediaImage = 0;
    let mediaAudio = 0;
    let mediaVideo = 0;

    for (const q of questions) {
      if (q.bank === 'lifeline') lifeline++;
      else if (q.bank === 'buzzer') buzzer++;
      else if (q.bank === 'tiebreaker') tiebreaker++;

      if (q.cueNotes.trim().length > 0 || q.media) {
        withCueNotes++;
      }
      if (q.media?.type === 'image') mediaImage++;
      else if (q.media?.type === 'audio') mediaAudio++;
      else if (q.media?.type === 'video') mediaVideo++;
    }

    return {
      total: questions.length,
      lifeline,
      buzzer,
      tiebreaker,
      withCueNotes,
      mediaTotal: mediaImage + mediaAudio + mediaVideo,
      mediaImage,
      mediaAudio,
      mediaVideo,
    };
  }, [questions]);

  const completedChecklistCount = CHECKLIST_ITEMS.filter(
    (item) => checkedMap[item.id]
  ).length;

  function handleToggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    soundEngine.setEnabled(!nextMuted);
    if (nextMuted) {
      setSuspensePlaying(false);
    } else {
      void soundEngine.unlock();
    }
  }

  function handleVolumeChange(nextVol: number) {
    setVolume(nextVol);
    soundEngine.setVolume(nextVol);
    if (muted && nextVol > 0) {
      setMuted(false);
      soundEngine.setEnabled(true);
    }
  }

  function handleTestCue(row: SfxMatrixRow) {
    if (muted) {
      setMuted(false);
      soundEngine.setEnabled(true);
    }
    void soundEngine.unlock();

    if (row.isLoop) {
      if (suspensePlaying) {
        soundEngine.play('suspense_stop');
        setSuspensePlaying(false);
      } else {
        soundEngine.play('suspense_start');
        setSuspensePlaying(true);
      }
      return;
    }

    soundEngine.play(row.cue);
  }

  function renderCueIcon(cue: SfxCue) {
    switch (cue) {
      case 'buzzer':
        return <Bell className="w-4 h-4 text-broadcast-electric-light" />;
      case 'correct':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      case 'wrong':
        return <XCircle className="w-4 h-4 text-rose-400" />;
      case 'tick':
        return <Clock className="w-4 h-4 text-slate-300" />;
      case 'suspense_start':
      case 'suspense_stop':
        return <Music className="w-4 h-4 text-purple-300" />;
      case 'lifeline':
        return <Sparkles className="w-4 h-4 text-amber-300" />;
      case 'fanfare':
        return <Trophy className="w-4 h-4 text-broadcast-gold-light" />;
    }
  }

  return (
    <section className="space-y-4">
      {/* 1. Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:grid-cols-4">
        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 shadow-broadcast-card print:bg-white print:border-slate-300 print:shadow-none">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 print:text-slate-600">
            Total Questions
          </div>
          <div className="font-mono text-3xl font-black text-white mt-1 print:text-black">
            {stats.total}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-bold">
            <span className="px-2 py-0.5 rounded bg-broadcast-gold/15 text-broadcast-gold-light border border-broadcast-gold/30 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
              Lifeline: {stats.lifeline}
            </span>
            <span className="px-2 py-0.5 rounded bg-broadcast-electric/15 text-broadcast-electric-light border border-broadcast-electric/30 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
              Buzzer: {stats.buzzer}
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
              Tie-Break: {stats.tiebreaker}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 shadow-broadcast-card print:bg-white print:border-slate-300 print:shadow-none">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 print:text-slate-600">
            AV / Audio Cue Notes
          </div>
          <div className="font-mono text-3xl font-black text-amber-200 mt-1 print:text-black">
            {stats.withCueNotes}
          </div>
          <p className="text-xs text-slate-400 mt-2 print:text-slate-600">
            Questions carrying stage AV notes or media assets
          </p>
        </div>

        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 shadow-broadcast-card print:bg-white print:border-slate-300 print:shadow-none">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-broadcast-electric-light print:text-slate-600">
            Uploaded Media Files
          </div>
          <div className="font-mono text-3xl font-black text-white mt-1 print:text-black">
            {stats.mediaTotal}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-300 print:text-slate-700">
            <span className="inline-flex items-center gap-1">
              <FileImage className="w-3.5 h-3.5 text-sky-400 print:text-slate-600" />
              {stats.mediaImage} Img
            </span>
            <span className="inline-flex items-center gap-1">
              <FileAudio className="w-3.5 h-3.5 text-amber-400 print:text-slate-600" />
              {stats.mediaAudio} Aud
            </span>
            <span className="inline-flex items-center gap-1">
              <FileVideo className="w-3.5 h-3.5 text-purple-400 print:text-slate-600" />
              {stats.mediaVideo} Vid
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-4 shadow-broadcast-card print:bg-white print:border-slate-300 print:shadow-none">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 print:text-slate-600">
            Built-In Web Audio SFX
          </div>
          <div className="font-mono text-3xl font-black text-emerald-300 mt-1 print:text-black">
            7
          </div>
          <p className="text-xs text-slate-400 mt-2 print:text-slate-600">
            Zero external MP3s required — synthesized offline in real time
          </p>
        </div>
      </div>

      {/* 2. Built-in Stage SFX Matrix & Pre-Show Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 print:block print:space-y-4">
        {/* Built-in Stage SFX Matrix & Audition Bar (7 cols) */}
        <div className="xl:col-span-7 rounded-2xl border border-broadcast-border bg-broadcast-navy/95 overflow-hidden shadow-broadcast-card print:bg-white print:border-slate-300 print:shadow-none cue-print-card">
          <div className="px-4 py-3 border-b border-broadcast-border bg-broadcast-surface/80 flex flex-wrap items-center justify-between gap-2 print:bg-slate-100 print:border-slate-300">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-broadcast-gold-light print:text-slate-800" />
              <div>
                <h2 className="text-sm font-extrabold text-white print:text-black">
                  Built-In Stage SFX Matrix & Audition Bar
                </h2>
                <p className="text-[11px] text-slate-400 print:text-slate-600">
                  All 7 synthesized broadcast cues — audition directly on your sound desk
                </p>
              </div>
            </div>

            {/* Master Audition Volume */}
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border print:hidden">
              <button
                type="button"
                onClick={handleToggleMute}
                className={`p-1 rounded-lg transition ${
                  muted
                    ? 'text-rose-400 bg-rose-500/15'
                    : 'text-emerald-300 bg-emerald-500/15'
                }`}
                title={muted ? 'Unmute audition audio' : 'Mute audition audio'}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                aria-label="SFX audition master volume"
                className="w-20 accent-broadcast-gold cursor-pointer h-1.5"
              />
              <span className="font-mono text-[11px] text-slate-300 w-9 text-right">
                {muted ? 'MUTE' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
          </div>

          <div className="divide-y divide-broadcast-border/60 print:divide-slate-200">
            {SFX_MATRIX.map((row) => {
              const isPlayingLoop = Boolean(row.isLoop && suspensePlaying);
              return (
                <div
                  key={row.cue}
                  className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-broadcast-surface/35 transition print:hover:bg-transparent"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="mt-0.5 shrink-0 print:hidden">
                      {renderCueIcon(row.cue)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-white print:text-black">
                          {row.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                            row.triggerType === 'Auto + Manual'
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 print:bg-slate-100 print:text-slate-700 print:border-slate-300'
                              : 'bg-purple-500/15 border-purple-500/35 text-purple-200 print:bg-slate-100 print:text-slate-700 print:border-slate-300'
                          }`}
                        >
                          {row.triggerType}
                        </span>
                      </div>
                      <div className="text-[11px] text-broadcast-gold-light/90 mt-0.5 print:text-slate-700">
                        {row.triggerRule}
                      </div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        {row.stageRole}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTestCue(row)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition print:hidden ${
                      isPlayingLoop
                        ? 'bg-purple-600 border-purple-400 text-white animate-pulse'
                        : 'bg-broadcast-panel hover:bg-broadcast-gold hover:text-broadcast-obsidian border-broadcast-border text-slate-100'
                    }`}
                  >
                    {isPlayingLoop ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Test Play
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Auditorium Audio & AV Pre-Show Checklist (5 cols) */}
        <div className="xl:col-span-5 rounded-2xl border border-broadcast-border bg-broadcast-navy/95 overflow-hidden shadow-broadcast-card flex flex-col print:bg-white print:border-slate-300 print:shadow-none cue-print-card">
          <div className="px-4 py-3 border-b border-broadcast-border bg-broadcast-surface/80 flex items-center justify-between gap-2 print:bg-slate-100 print:border-slate-300">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-400 print:text-slate-800" />
              <div>
                <h2 className="text-sm font-extrabold text-white print:text-black">
                  Auditorium AV Pre-Show Checklist
                </h2>
                <p className="text-[11px] text-slate-400 print:text-slate-600">
                  Saved automatically on this browser ({completedChecklistCount}/
                  {CHECKLIST_ITEMS.length} ready)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCheckedMap({})}
              className="px-2.5 py-1 rounded-lg border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border text-[11px] font-bold text-slate-300 inline-flex items-center gap-1 print:hidden"
              title="Reset checklist items"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="p-3.5 space-y-2 flex-1">
            {CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(checkedMap[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() =>
                    setCheckedMap((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                  className={`w-full text-left flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition select-none ${
                    checked
                      ? 'bg-emerald-500/12 border-emerald-500/45 print:bg-slate-50 print:border-slate-400'
                      : 'bg-broadcast-obsidian/70 border-broadcast-border/80 hover:border-broadcast-border print:bg-white print:border-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition ${
                      checked
                        ? 'bg-emerald-500 border-emerald-400 text-broadcast-obsidian print:bg-black print:text-white print:border-black'
                        : 'bg-broadcast-surface border-broadcast-border text-transparent print:bg-white print:border-slate-500'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                  <span className="min-w-0 flex-1 block">
                    <span
                      className={`block text-xs font-bold ${
                        checked
                          ? 'text-emerald-200 line-through decoration-emerald-400/60 print:text-slate-600'
                          : 'text-white print:text-black'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="block text-[11px] text-slate-400 mt-0.5 leading-relaxed print:text-slate-600">
                      {item.detail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
