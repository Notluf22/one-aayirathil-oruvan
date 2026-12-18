import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Monitor,
  ShieldCheck,
  Smartphone,
  Wifi,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import type { NetworkInfoResponse } from '@shared/types';

export default function HomePage() {
  const [netInfo, setNetInfo] = useState<NetworkInfoResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/network-info')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load network info');
        return res.json() as Promise<NetworkInfoResponse>;
      })
      .then((data) => {
        if (active) setNetInfo(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Network error');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      to: '/display',
      title: 'Audience Display',
      subtitle: '16:9 Stage LED & Auditorium Screen',
      description:
        'Full-screen broadcast canvas with live questions, scores, buzz overlays, Audience Poll chart, and winner podium.',
      icon: Monitor,
      accent: 'from-broadcast-gold/25 to-amber-500/5 border-broadcast-gold/40 hover:border-broadcast-gold',
      badge: 'LED WALL / PROJECTOR',
      badgeColor: 'text-broadcast-gold-light bg-broadcast-gold/15 border-broadcast-gold/30',
    },
    {
      to: '/admin',
      title: 'Quizmaster Console',
      subtitle: 'Show Control, Questions & Soundboard',
      description:
        'Control rounds, arm/pass buzzers, approve lifelines, manage questions & media, and trigger live broadcast SFX.',
      icon: ShieldCheck,
      accent: 'from-broadcast-electric/25 to-blue-500/5 border-broadcast-electric/40 hover:border-broadcast-electric',
      badge: 'HOST / PRODUCER',
      badgeColor: 'text-broadcast-electric-light bg-broadcast-electric/15 border-broadcast-electric/30',
    },
    {
      to: '/play',
      title: 'Team Buzzer & Lifeline',
      subtitle: 'Contestant Mobile Console (Max 2 / Team)',
      description:
        'Ultra-low-latency buzzer pad, Hot Seat lifeline requests, live scores, and automatic reconnect.',
      icon: Smartphone,
      accent: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/35 hover:border-emerald-400',
      badge: 'CONTESTANT PHONES',
      badgeColor: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      to: '/cues',
      title: 'Master Cue Sheet & Audio',
      subtitle: 'Stage SFX Audition, AV Checklist & Print Script',
      description:
        'Password-protected master question bank, audio/media cue requirements, 7-cue SFX tester, and spoiler-free AV PDF printout.',
      icon: ClipboardList,
      accent: 'from-purple-500/20 to-amber-500/5 border-purple-400/35 hover:border-purple-400',
      badge: 'AV / SOUND / SCRIPT',
      badgeColor: 'text-purple-200 bg-purple-500/15 border-purple-400/35',
    },
  ];

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col justify-between p-6 md:p-10">
      <div className="max-w-6xl w-full mx-auto space-y-10">
        {/* Header */}
        <header className="text-center space-y-4 pt-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-broadcast-surface/90 border border-broadcast-gold/30 text-xs font-semibold tracking-[0.22em] uppercase text-broadcast-gold-light">
            <Sparkles className="w-3.5 h-3.5" />
            Jesus Youth Kerala • Live Grand Finale
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-wide gold-text-gradient">
            ONE | Aayirathil Oruvan
          </h1>
          <p className="font-malayalam text-lg md:text-xl text-slate-300">
            ആയിരത്തിൽ ഒരുവൻ — Live Quiz Broadcast Suite (Cloud &amp; Stage Wi-Fi)
          </p>
        </header>

        {/* Main 4 Launcher Cards (2x2 Grid) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`group relative rounded-2xl border bg-gradient-to-b ${card.accent} bg-broadcast-navy/85 backdrop-blur-md p-6 flex flex-col justify-between shadow-broadcast-card transition-all duration-200 hover:-translate-y-1`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-bold tracking-widest px-2.5 py-1 rounded-md border ${card.badgeColor}`}
                    >
                      {card.badge}
                    </span>
                    <Icon className="w-6 h-6 text-slate-300 group-hover:text-white transition-colors" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-white group-hover:text-broadcast-gold-light transition-colors">
                      {card.title}
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">{card.subtitle}</p>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-sm font-semibold text-white">
                  <span className="font-mono text-xs text-slate-400">{card.to}</span>
                  <span className="inline-flex items-center gap-1.5 text-broadcast-gold-light group-hover:translate-x-0.5 transition-transform">
                    Launch <ExternalLink className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        {/* LAN Onboarding & QR Panel */}
        <section className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 backdrop-blur-md p-6 md:p-8 shadow-broadcast-card">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="shrink-0">
              {netInfo?.playQrDataUrl ? (
                <div className="p-3 bg-white rounded-2xl shadow-gold-glow">
                  <img
                    src={netInfo.playQrDataUrl}
                    alt="Scan to join /play"
                    className="w-44 h-44 md:w-48 md:h-48 block"
                  />
                </div>
              ) : (
                <div className="w-44 h-44 md:w-48 md:h-48 rounded-2xl bg-broadcast-surface border border-broadcast-border flex items-center justify-center text-xs text-slate-400 text-center p-4">
                  {error ? `Unable to load QR: ${error}` : 'Generating LAN QR...'}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4 text-center md:text-left">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-broadcast-electric-light">
                <Wifi className="w-4 h-4" />
                Live Player Onboarding (Cloud &amp; Stage Wi-Fi)
              </div>
              <h3 className="text-2xl font-bold text-white">
                Contestant Phones Scan to Join
              </h3>
              <p className="text-sm text-slate-300 max-w-xl">
                Connect all 6 finalist teams (up to 2 phones per team) via the live
                show link or local stage router. Scan the QR code or open the Play URL
                below to enter{' '}
                <span className="font-mono text-broadcast-gold-light">/play</span>.
              </p>

              {netInfo && (
                <div className="space-y-2 pt-1">
                  <div className="inline-flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-xl bg-broadcast-obsidian/80 border border-broadcast-gold/30">
                    <span className="text-xs uppercase tracking-wider text-slate-400">
                      Primary Play URL:
                    </span>
                    <span className="font-mono text-sm md:text-base font-bold text-broadcast-gold-light">
                      {netInfo.playUrl}
                    </span>
                  </div>
                  {netInfo.lanAddresses.length > 1 && (
                    <div className="text-xs text-slate-400 font-mono">
                      Alternate LAN URLs: {netInfo.lanAddresses.slice(1).join(' • ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <footer className="max-w-6xl w-full mx-auto pt-8 text-center text-xs text-slate-500">
        ONE | Aayirathil Oruvan • Live Quiz Broadcast Engine • 6 Finalist Teams • Cloud &amp; Local Stage Wi-Fi Ready
      </footer>
    </div>
  );
}
