import type { SfxCue } from '../../../shared/types';

// Synthesised stage sound effects (no audio files needed, works offline).
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.8;

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
  }
  void ctx.resume();
  return ctx.state !== 'suspended';
}

export function audioReady() {
  return !!ctx && ctx.state === 'running';
}

export function setVolume(v: number) {
  volume = v;
  if (master) master.gain.value = v;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.3, endFreq?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.5, lowpass = 800) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

let overrides: Partial<Record<SfxCue, string>> = {};
const players: Partial<Record<SfxCue, HTMLAudioElement>> = {};
/** Admin-uploaded files that replace built-in cues */
export function setSoundOverrides(map: Partial<Record<SfxCue, string>> | undefined) {
  overrides = map ?? {};
  for (const k of Object.keys(players) as SfxCue[]) if (players[k]!.dataset.src !== overrides[k]) delete players[k];
  for (const [k, url] of Object.entries(overrides) as [SfxCue, string][]) {
    if (url && !players[k]) {
      const a = new Audio(url);
      a.preload = 'auto';
      a.dataset.src = url;
      players[k] = a;
    }
  }
}

/** stop any playing uploaded cue (e.g. question music when the answer is revealed) */
function stopOverrides(except?: SfxCue) {
  for (const [k, a] of Object.entries(players) as [SfxCue, HTMLAudioElement][]) if (k !== except && k !== 'tick' && !a.paused) a.pause();
}

export function playSfx(cue: SfxCue) {
  const file = players[cue];
  if (cue !== 'tick') stopOverrides(cue);
  if (file) {
    file.volume = volume;
    file.currentTime = 0;
    void file.play().catch(() => undefined);
    return;
  }
  if (!ctx) return;
  switch (cue) {
    case 'question':
      // short two-note notification chime
      tone(1318, 0, 0.18, 'sine', 0.28);
      tone(1760, 0.11, 0.35, 'sine', 0.24);
      tone(2637, 0.11, 0.25, 'sine', 0.05);
      break;
    case 'tick':
      tone(1200, 0, 0.05, 'square', 0.08);
      break;
    case 'boom':
      noise(0, 1.6, 0.9, 400);
      tone(90, 0, 1.2, 'sine', 0.6, 30);
      break;
    case 'correct':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.4, 'triangle', 0.25));
      break;
    case 'wrong':
      tone(220, 0, 0.35, 'sawtooth', 0.2, 140);
      tone(150, 0.3, 0.5, 'sawtooth', 0.2, 90);
      break;
    case 'buzz':
      tone(880, 0, 0.12, 'square', 0.25);
      tone(1320, 0.1, 0.25, 'square', 0.2);
      break;
    case 'reveal':
      tone(392, 0, 0.6, 'triangle', 0.25);
      tone(587, 0.12, 0.8, 'triangle', 0.22);
      tone(784, 0.24, 1.0, 'sine', 0.2);
      break;
    case 'lifeline':
      [660, 880, 660, 880].forEach((f, i) => tone(f, i * 0.12, 0.15, 'sine', 0.2));
      break;
    case 'fanfare':
      [523, 523, 523, 659, 784, 1047].forEach((f, i) => tone(f, [0, 0.15, 0.3, 0.45, 0.65, 0.9][i], i === 5 ? 1.4 : 0.2, 'sawtooth', 0.15));
      break;
    case 'whoosh':
      noise(0, 0.5, 0.25, 2500);
      break;
  }
}
