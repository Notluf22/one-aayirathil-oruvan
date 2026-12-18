import { Link } from 'react-router-dom';
import { Logo } from '../components/Common';
import { JoinQr } from './AdminPage';

const TILES = [
  { to: '/display', icon: '📺', title: 'Stage Display', sub: 'Projector · fills the screen' },
  { to: '/wall', icon: '🟦', title: 'LED Wall', sub: 'Keeps 16:9 on any wall size' },
  { to: '/admin', icon: '🎛️', title: 'Admin Console', sub: 'Runs the show · password' },
  { to: '/host', icon: '🎤', title: 'Host View', sub: 'Answers & notes · tablet' },
  { to: '/play', icon: '📱', title: 'Contestant', sub: 'Buzzer & lifelines · phone' },
  { to: '/cues', icon: '📋', title: 'Cue Sheet', sub: 'Printable run sheet' },
];

export default function HomePage() {
  return (
    <div className="stage-bg relative min-h-screen overflow-hidden px-6 py-10">
      <div className="beam" style={{ left: '10%' }} />
      <div className="beam" style={{ right: '10%', animationDelay: '-4s' }} />
      <div className="relative mx-auto max-w-5xl">
        <Logo className="pop mx-auto w-full max-w-xl drop-shadow-[0_0_50px_rgba(46,139,255,.45)]" />
        <div className="gold-line mx-auto my-5 w-2/3" />
        <div className="mb-8 text-center font-display tracking-[0.35em] text-gold">JESUS YOUTH KERALA • ONE EDITION</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TILES.map((t) => (
            <Link key={t.to} to={t.to} className="glass group rounded-2xl p-5 transition hover:-translate-y-1 hover:border-gold">
              <div className="text-3xl">{t.icon}</div>
              <div className="mt-2 font-display text-xl font-bold group-hover:text-gold">{t.title}</div>
              <div className="text-sm text-slate-400">{t.sub}</div>
            </Link>
          ))}
          <div className="sm:col-span-2 lg:col-span-1">
            <JoinQr />
          </div>
        </div>
      </div>
    </div>
  );
}
