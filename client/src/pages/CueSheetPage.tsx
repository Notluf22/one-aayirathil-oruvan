import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  ExternalLink,
  Loader2,
  LogOut,
  Monitor,
  Printer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { AdminGameState } from '@shared/types';
import {
  ADMIN_TOKEN_STORAGE_KEY,
  createAppSocket,
  useSocketConnection,
  type AppSocket,
} from '../lib/socket';
import { soundEngine } from '../lib/soundEngine';
import { AdminLoginGate } from '../components/admin/AdminLoginGate';
import { StageAudioSection } from '../components/cues/StageAudioSection';
import {
  MasterCueList,
  type BankFilter,
} from '../components/cues/MasterCueList';

export default function CueSheetPage() {
  const [token, setToken] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      saved = null;
    }

    if (!saved) {
      setVerifying(false);
      return;
    }

    fetch('/api/admin/verify', {
      headers: { 'x-admin-token': saved },
    })
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setToken(saved);
        } else {
          try {
            window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
          setAuthError('Previous studio session expired. Please sign in again.');
        }
      })
      .catch(() => {
        if (active) {
          setAuthError('Unable to verify session with server.');
        }
      })
      .finally(() => {
        if (active) setVerifying(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleAuthenticated(newToken: string) {
    try {
      window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, newToken);
    } catch {
      // ignore storage errors
    }
    setAuthError(null);
    setToken(newToken);
  }

  const handleLogout = useCallback((reason?: string) => {
    soundEngine.stopSuspense();
    try {
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setToken(null);
    if (reason) {
      setAuthError(reason);
    }
  }, []);

  if (verifying) {
    return (
      <div className="min-h-screen broadcast-grid-bg text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-broadcast-gold animate-spin" />
          <p className="text-sm text-slate-300 font-semibold">
            Opening Master Cue Sheet & Audio Requirements...
          </p>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <AdminLoginGate
        onAuthenticated={handleAuthenticated}
        initialError={authError}
      />
    );
  }

  return <CueSheetWorkspace adminToken={token} onLogout={handleLogout} />;
}

interface CueSheetWorkspaceProps {
  adminToken: string;
  onLogout: (reason?: string) => void;
}

function CueSheetWorkspace({ adminToken, onLogout }: CueSheetWorkspaceProps) {
  const [socket] = useState<AppSocket>(() =>
    createAppSocket({ adminToken, autoConnect: true })
  );
  const connection = useSocketConnection(socket);
  const [state, setState] = useState<AdminGameState | null>(null);

  const [bankFilter, setBankFilter] = useState<BankFilter>('all');
  const [avOnly, setAvOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAnswers, setShowAnswers] = useState(true);

  useEffect(() => {
    const joinAdmin = () => {
      socket.emit('admin:join', { token: adminToken }, (res) => {
        if (!res.ok) {
          onLogout(res.error || 'Admin session expired. Please sign in again.');
          return;
        }
        if (res.state) {
          setState(res.state);
        }
      });
    };

    const onStateAdmin = (nextState: AdminGameState) => {
      setState(nextState);
    };

    socket.on('connect', joinAdmin);
    socket.on('state:admin', onStateAdmin);

    if (socket.connected) {
      joinAdmin();
    }

    return () => {
      socket.off('connect', joinAdmin);
      socket.off('state:admin', onStateAdmin);
      soundEngine.stopSuspense();
      socket.disconnect();
    };
  }, [socket, adminToken, onLogout]);

  if (!state) {
    return (
      <div className="min-h-screen broadcast-grid-bg text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-8 h-8 text-broadcast-electric-light animate-spin" />
          <div className="text-sm font-bold text-white">
            Syncing Master Question Bank & Cue Sheet...
          </div>
          <div className="text-xs text-slate-400">
            {connection.lastError
              ? `Socket error: ${connection.lastError}`
              : 'Waiting for real-time studio state'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col print:bg-white print:text-black">
      {/* Scoped Print Styles for Crisp Black-on-White Cue Sheet PDF */}
      <style>{`
        @media print {
          @page {
            margin: 12mm;
          }
          html, body, #root {
            background: #ffffff !important;
            color: #0f172a !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .broadcast-grid-bg {
            background: #ffffff !important;
            background-image: none !important;
          }
          .cue-print-card {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* Screen Header (hidden on print) */}
      <header className="sticky top-0 z-30 border-b border-broadcast-border bg-broadcast-navy/95 backdrop-blur-md shadow-lg print:hidden">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-broadcast-gold-light via-broadcast-gold to-broadcast-gold-dark flex items-center justify-center text-broadcast-obsidian shrink-0 shadow-gold-glow">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-extrabold tracking-wide gold-text-gradient truncate">
                {state.settings.showTitle || 'ONE | Aayirathil Oruvan'}
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Master Cue Sheet & Audio Requirements
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                connection.connected
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse'
              }`}
            >
              {connection.connected ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span>{connection.connected ? 'LIVE SYNC' : 'OFFLINE'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border text-slate-100 text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Admin Console
            </Link>

            <a
              href="/display"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-broadcast-gold/35 bg-broadcast-gold/10 hover:bg-broadcast-gold/20 text-broadcast-gold-light text-xs font-bold transition"
            >
              <Monitor className="w-3.5 h-3.5" />
              /display
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-broadcast-gold hover:bg-broadcast-gold-light text-broadcast-obsidian text-xs font-extrabold transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>

            <button
              type="button"
              onClick={() => onLogout()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Print-Only Masthead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4 px-2">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-black">
              {state.settings.showTitle || 'ONE | Aayirathil Oruvan'} — Master Cue
              Sheet & Audio Requirements
            </h1>
            <p className="text-xs text-slate-700 mt-0.5">
              Jesus Youth Kerala • Grand Finale •{' '}
              {showAnswers
                ? 'HOST / QUIZMASTER EDITION (WITH ANSWERS)'
                : 'AV OPERATOR EDITION (SPOILER-FREE — ANSWERS HIDDEN)'}
            </p>
          </div>
          <div className="text-right text-[11px] font-mono text-slate-700">
            <div>Printed: {new Date().toLocaleString()}</div>
            <div>
              Bank: {bankFilter.toUpperCase()}
              {avOnly ? ' • AV CUES ONLY' : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-5 space-y-6 print:px-0 print:py-0 print:space-y-4">
        <StageAudioSection questions={state.questions} />

        <MasterCueList
          questions={state.questions}
          activeQuestionId={state.activeQuestionFull?.id ?? null}
          bankFilter={bankFilter}
          onBankFilterChange={setBankFilter}
          avOnly={avOnly}
          onAvOnlyChange={setAvOnly}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          showAnswers={showAnswers}
          onShowAnswersChange={setShowAnswers}
          onPrint={() => window.print()}
        />
      </main>
    </div>
  );
}
