import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';

interface AdminLoginGateProps {
  onAuthenticated: (token: string) => void;
  initialError?: string | null;
}

export function AdminLoginGate({
  onAuthenticated,
  initialError,
}: AdminLoginGateProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setError('Please enter the Quizmaster password.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setError(data.error || 'Invalid admin password.');
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Unable to reach quiz server. Check your local network connection.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-broadcast-border bg-broadcast-navy/95 backdrop-blur-xl shadow-broadcast-card overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-broadcast-electric via-broadcast-gold to-broadcast-electric" />
        <div className="p-8 space-y-6">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-broadcast-surface border border-broadcast-gold/30 text-[11px] font-semibold uppercase tracking-[0.2em] text-broadcast-gold-light">
              <Sparkles className="w-3.5 h-3.5" />
              Broadcast Studio Control
            </div>
            <h1 className="font-display text-3xl font-extrabold gold-text-gradient tracking-wide">
              ONE | Aayirathil Oruvan
            </h1>
            <p className="font-malayalam text-sm text-slate-400">
              ആയിരത്തിൽ ഒരുവൻ — Game-Master Console
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Quizmaster Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  placeholder="Enter studio password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-white placeholder-slate-500 focus:outline-none focus:border-broadcast-gold focus:ring-1 focus:ring-broadcast-gold font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light text-broadcast-obsidian font-bold text-sm tracking-wide flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-50 shadow-gold-glow"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting ? 'Authenticating...' : 'Unlock Broadcast Console'}
            </button>
          </form>

          <div className="pt-3 border-t border-broadcast-border/70 flex items-center justify-between text-[11px] text-slate-500">
            <span>Rehearsal default hint:</span>
            <code className="px-2 py-0.5 rounded bg-broadcast-obsidian border border-broadcast-border/60 font-mono text-slate-400">
              one2026
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
