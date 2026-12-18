import type { SfxCue } from '@shared/types';

export type SoundCue = SfxCue | 'click';

interface SuspenseNodes {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  lfo: OscillatorNode;
  pulseTimer: number;
  masterGain: GainNode;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.75;
  private suspense: SuspenseNodes | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play a silent 1-sample buffer to satisfy iOS/Safari autoplay gates
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume : 0,
        this.ctx.currentTime,
        0.02
      );
    }
    if (!enabled) {
      this.stopSuspense();
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public play(cue: SoundCue): void {
    if (cue === 'suspense_stop') {
      this.stopSuspense();
      return;
    }
    if (!this.enabled) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    switch (cue) {
      case 'buzzer':
        this.playBuzzer(ctx, this.masterGain);
        break;
      case 'correct':
        this.playCorrect(ctx, this.masterGain);
        break;
      case 'wrong':
        this.playWrong(ctx, this.masterGain);
        break;
      case 'tick':
        this.playTick(ctx, this.masterGain);
        break;
      case 'suspense_start':
        this.startSuspense(ctx, this.masterGain);
        break;
      case 'lifeline':
        this.playLifeline(ctx, this.masterGain);
        break;
      case 'fanfare':
        this.playFanfare(ctx, this.masterGain);
        break;
      case 'click':
        this.playClick(ctx, this.masterGain);
        break;
    }
  }

  private playBuzzer(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.42);
    filter.connect(dest);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.55, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    env.connect(filter);

    // Bright broadcast horn chord (E4 + B4 + E5)
    const freqs = [329.63, 493.88, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.04);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  private playCorrect(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.25;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.38, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(dest);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.58);
      overtone.stop(start + 0.58);
    });
  }

  private playWrong(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const tones = [
      { freq: 185, start: 0, dur: 0.24 },
      { freq: 146.83, start: 0.22, dur: 0.38 },
    ];

    tones.forEach(({ freq, start, dur }) => {
      const t = now + start;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      filter.connect(dest);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.42, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      gain.connect(filter);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.015, t);

      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    });
  }

  private playTick(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  private playLifeline(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const notes = [293.66, 440.0, 587.33, 739.99, 880.0]; // D major 9 shimmer
    notes.forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  private playFanfare(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const melody = [
      { freqs: [261.63, 392.0, 523.25], start: 0.0, dur: 0.25 },
      { freqs: [293.66, 440.0, 587.33], start: 0.22, dur: 0.25 },
      { freqs: [329.63, 493.88, 659.25], start: 0.44, dur: 0.28 },
      { freqs: [392.0, 587.33, 783.99], start: 0.72, dur: 0.35 },
      { freqs: [261.63, 392.0, 523.25, 659.25, 1046.5], start: 1.05, dur: 1.2 },
    ];

    melody.forEach(({ freqs, start, dur }) => {
      const t = now + start;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, t);
      filter.connect(dest);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.03);
      gain.gain.setValueAtTime(0.24, t + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      gain.connect(filter);

      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      });
    });
  }

  private playClick(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  private startSuspense(ctx: AudioContext, dest: AudioNode): void {
    this.stopSuspense();

    const now = ctx.currentTime;
    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.001, now);
    bedGain.gain.linearRampToValueAtTime(0.22, now + 0.6);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.Q.value = 3;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.25;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.value = 73.42; // D2
    osc2.frequency.value = 110.0; // A2

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(bedGain);
    bedGain.connect(dest);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    // Subtle heartbeat pulse every 1.2s
    const triggerPulse = () => {
      if (!this.ctx || !this.suspense) return;
      const t = this.ctx.currentTime;
      const pOsc = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      pOsc.type = 'sine';
      pOsc.frequency.setValueAtTime(58, t);
      pOsc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      pGain.gain.setValueAtTime(0.001, t);
      pGain.gain.linearRampToValueAtTime(0.25, t + 0.02);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      pOsc.connect(pGain);
      pGain.connect(bedGain);
      pOsc.start(t);
      pOsc.stop(t + 0.22);
    };

    triggerPulse();
    const pulseTimer = window.setInterval(triggerPulse, 1200);

    this.suspense = {
      osc1,
      osc2,
      lfo,
      pulseTimer,
      masterGain: bedGain,
    };
  }

  public stopSuspense(): void {
    if (!this.suspense) return;
    const nodes = this.suspense;
    this.suspense = null;
    window.clearInterval(nodes.pulseTimer);

    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        nodes.masterGain.gain.cancelScheduledValues(now);
        nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
        nodes.osc1.stop(now + 0.35);
        nodes.osc2.stop(now + 0.35);
        nodes.lfo.stop(now + 0.35);
      } catch {
        // ignore if already stopped
      }
    }
  }
}

export const soundEngine = new SoundEngine();
