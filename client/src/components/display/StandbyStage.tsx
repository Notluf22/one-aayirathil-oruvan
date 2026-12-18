import { Sparkles } from 'lucide-react';

export function StandbyStage() {
  return (
    <div className="relative flex flex-1 min-h-0 flex-col items-center justify-center overflow-hidden px-10 select-none">
      {/* Sweeping Golden Studio Light Beams */}
      <div
        className="display-beam-left pointer-events-none absolute -top-28 left-[18%] h-[125%] w-72 origin-top"
        style={{
          background:
            'linear-gradient(180deg, rgba(245,184,46,0.34) 0%, rgba(245,184,46,0.08) 45%, transparent 82%)',
          filter: 'blur(26px)',
        }}
      />
      <div
        className="display-beam-right pointer-events-none absolute -top-28 right-[18%] h-[125%] w-72 origin-top"
        style={{
          background:
            'linear-gradient(180deg, rgba(46,139,255,0.28) 0%, rgba(245,184,46,0.1) 48%, transparent 82%)',
          filter: 'blur(28px)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 52% at 50% 48%, rgba(245,184,46,0.14) 0%, rgba(46,139,255,0.06) 45%, transparent 75%)',
        }}
      />

      {/* Concentric Subtle Broadcast Rings */}
      <div className="pointer-events-none absolute h-[520px] w-[520px] rounded-full border border-broadcast-gold/10" />
      <div className="pointer-events-none absolute h-[700px] w-[700px] rounded-full border border-broadcast-electric/10" />

      {/* Centerpiece Emblem */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-broadcast-gold/35 bg-broadcast-navy/75 px-5 py-1.5 backdrop-blur-md shadow-[0_0_30px_rgba(245,184,46,0.16)]">
          <Sparkles className="h-4 w-4 text-broadcast-gold" />
          <span className="text-xs font-bold uppercase tracking-[0.34em] text-broadcast-gold-light">
            Jesus Youth Kerala • Grand Finale
          </span>
          <Sparkles className="h-4 w-4 text-broadcast-gold" />
        </div>

        {/* Monumental ONE Typography */}
        <h1
          className="font-display font-extrabold leading-[0.88] tracking-[0.14em] display-gold-shimmer"
          style={{
            fontSize: 'clamp(6.5rem, 15vw, 12.5rem)',
            filter: 'drop-shadow(0 12px 44px rgba(245, 184, 46, 0.32))',
          }}
        >
          ONE
        </h1>

        {/* Ornate Gold Hairline */}
        <div className="my-4 flex items-center gap-4 w-full max-w-2xl">
          <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-broadcast-gold/70 to-broadcast-gold" />
          <div className="h-3 w-3 rotate-45 border border-broadcast-gold-light bg-broadcast-gold shadow-[0_0_16px_rgba(245,184,46,0.9)]" />
          <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-broadcast-gold/70 to-broadcast-gold" />
        </div>

        {/* AAYIRATHIL ORUVAN Subtitle */}
        <p
          className="font-display font-bold uppercase tracking-[0.32em] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]"
          style={{ fontSize: 'clamp(1.75rem, 3.6vw, 3.25rem)' }}
        >
          AAYIRATHIL ORUVAN
        </p>

        {/* Subtle Malayalam Title Echo */}
        <p className="mt-2 font-malayalam text-xl md:text-2xl font-semibold tracking-wide text-broadcast-gold-light/80">
          ആയിരത്തിൽ ഒരുവൻ
        </p>

        <div className="mt-7 flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
          <span>6 Finalist Zones</span>
          <span className="h-1.5 w-1.5 rounded-full bg-broadcast-gold/70" />
          <span>Live Quiz Championship</span>
          <span className="h-1.5 w-1.5 rounded-full bg-broadcast-electric/80" />
          <span>One Champion</span>
        </div>
      </div>
    </div>
  );
}
