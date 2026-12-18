import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import {
  FALSE_START_COOLDOWN_MS,
  LIFELINE_LABELS,
  type LifelineId,
  type PublicGameState,
} from '@shared/types';
import {
  getOrCreateDeviceId,
  getSharedSocket,
  useSocketConnection,
} from '../lib/socket';
import { soundEngine } from '../lib/soundEngine';
import JoinScreen from '../components/play/JoinScreen';
import PlayHeader from '../components/play/PlayHeader';
import QuestionMirror from '../components/play/QuestionMirror';
import BuzzerPanel from '../components/play/BuzzerPanel';
import LifelinePanel from '../components/play/LifelinePanel';
import {
  ResultsView,
  StandbyView,
} from '../components/play/StandbyAndResultsView';
import { useWakeLock } from '../components/play/useWakeLock';
import {
  clearStoredPlaySession,
  getDefaultTeamsFallback,
  loadClickSoundEnabled,
  loadStoredPlaySession,
  saveClickSoundEnabled,
  saveStoredPlaySession,
  triggerHaptic,
  type StoredPlaySession,
  type ToastNotice,
} from '../components/play/playTypes';

export default function PlayPage() {
  const socket = useMemo(() => getSharedSocket(), []);
  const connection = useSocketConnection(socket);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const initialSavedSession = useMemo(() => loadStoredPlaySession(), []);
  const defaultTeams = useMemo(() => getDefaultTeamsFallback(), []);

  // Session & Join Form State
  const [joinedSession, setJoinedSession] = useState<StoredPlaySession | null>(
    null
  );
  const [restoringSession, setRestoringSession] = useState<boolean>(
    Boolean(initialSavedSession)
  );
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(
    initialSavedSession?.teamId ?? null
  );
  const [playerNameInput, setPlayerNameInput] = useState<string>(
    initialSavedSession?.playerName ?? ''
  );
  const [roomPinInput, setRoomPinInput] = useState<string>(
    initialSavedSession?.roomPin ?? ''
  );
  const [submittingJoin, setSubmittingJoin] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<string | null>(null);

  // Live Public Game State
  const [publicState, setPublicState] = useState<PublicGameState | null>(null);
  const [displayRemainingMs, setDisplayRemainingMs] = useState(0);

  // Local Preferences
  const [clickSoundEnabled, setClickSoundEnabled] = useState<boolean>(() =>
    loadClickSoundEnabled()
  );

  // Buzzer False-Start Cooldown
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownTotalMs, setCooldownTotalMs] = useState<number>(
    FALSE_START_COOLDOWN_MS
  );
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState<number>(0);
  const [falseStartMessage, setFalseStartMessage] = useState<string | null>(
    null
  );

  // Lifeline Request UI & Toasts
  const [localSubmittingLifeline, setLocalSubmittingLifeline] =
    useState<LifelineId | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  // Refs for fresh state inside socket & DOM event listeners
  const sessionRef = useRef<StoredPlaySession | null>(initialSavedSession);
  const publicStateRef = useRef<PublicGameState | null>(null);
  const rejoiningRef = useRef(false);
  const serverClockOffsetRef = useRef(0);
  const lastFalseStartAtRef = useRef(0);
  const prevWonBuzzRef = useRef(false);
  const prevPendingLifelineRef =
    useRef<PublicGameState['pendingLifelineRequest']>(null);
  const timerAnchorRef = useRef<{
    remainingMs: number;
    receivedAt: number;
    running: boolean;
  }>({ remainingMs: 0, receivedAt: Date.now(), running: false });
  const toastCounterRef = useRef(0);

  // Screen Wake Lock while actively joined
  const wakeLock = useWakeLock(Boolean(joinedSession));

  // Sync SoundEngine enabled flag with user's click-sound preference
  useEffect(() => {
    soundEngine.setEnabled(clickSoundEnabled);
  }, [clickSoundEnabled]);

  const showToast = useCallback(
    (tone: ToastNotice['tone'], message: string) => {
      toastCounterRef.current += 1;
      const id = toastCounterRef.current;
      setToast({ id, tone, message });
    },
    []
  );

  // Auto-dismiss toasts after 4.5s
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 4500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const playLocalClick = useCallback(() => {
    if (!clickSoundEnabled) return;
    if (!soundEngine.isUnlocked()) {
      void soundEngine.unlock();
    }
    soundEngine.play('click');
  }, [clickSoundEnabled]);

  const applyPublicState = useCallback(
    (nextState: PublicGameState) => {
      const nowClient = Date.now();
      if (typeof nextState.serverTimeMs === 'number') {
        serverClockOffsetRef.current = nextState.serverTimeMs - nowClient;
      }

      timerAnchorRef.current = {
        remainingMs: nextState.timer.remainingMs,
        receivedAt: nowClient,
        running: nextState.timer.running,
      };
      setDisplayRemainingMs(nextState.timer.remainingMs);

      const myTeamId = sessionRef.current?.teamId ?? null;
      if (myTeamId !== null) {
        // 1. Celebratory haptic when our team wins first buzz
        const isNowWon =
          nextState.roundMode === 'buzzer' &&
          nextState.buzzerStatus === 'buzzed' &&
          nextState.activeBuzzTeamId === myTeamId;
        if (isNowWon && !prevWonBuzzRef.current) {
          triggerHaptic([80, 40, 120]);
        }
        prevWonBuzzRef.current = isNowWon;

        // 2. Detect denied pending lifeline request
        const prevPending = prevPendingLifelineRef.current;
        const nextPending = nextState.pendingLifelineRequest;
        if (prevPending && prevPending.teamId === myTeamId) {
          const cleared = !nextPending || nextPending.id !== prevPending.id;
          if (cleared) {
            const myNextTeam = nextState.teams.find((t) => t.id === myTeamId);
            if (
              myNextTeam &&
              myNextTeam.lifelines[prevPending.lifelineId] === 'available' &&
              nextState.roundMode === 'lifeline'
            ) {
              showToast(
                'warning',
                `${LIFELINE_LABELS[prevPending.lifelineId]} request was declined by the Quizmaster.`
              );
              triggerHaptic([70, 50, 70]);
            }
          }
        }
        prevPendingLifelineRef.current = nextPending;

        // 3. Clear optimistic lifeline submission once reflected
        setLocalSubmittingLifeline((submittingId) => {
          if (!submittingId) return null;
          const myNextTeam = nextState.teams.find((t) => t.id === myTeamId);
          if (
            (nextPending?.teamId === myTeamId &&
              nextPending.lifelineId === submittingId) ||
            (myNextTeam && myNextTeam.lifelines[submittingId] !== 'available')
          ) {
            return null;
          }
          return submittingId;
        });

        // 4. Sync server-side device cooldown if reconnecting during cooldown
        const myNextTeam = nextState.teams.find((t) => t.id === myTeamId);
        const myDevice = myNextTeam?.connectedDevices.find(
          (d) => d.deviceId === deviceId
        );
        if (myDevice && myDevice.cooldownUntil > nextState.serverTimeMs) {
          const remaining = Math.min(
            FALSE_START_COOLDOWN_MS,
            myDevice.cooldownUntil - nextState.serverTimeMs
          );
          if (remaining > 150) {
            setCooldownUntilMs((prev) =>
              Math.max(prev, nowClient + remaining)
            );
          }
        }
      } else {
        prevWonBuzzRef.current = false;
        prevPendingLifelineRef.current = nextState.pendingLifelineRequest;
      }

      publicStateRef.current = nextState;
      setPublicState(nextState);
    },
    [deviceId, showToast]
  );

  // Resolve a non-empty player name if user leaves the optional field blank
  const resolvePlayerName = useCallback(
    (rawName: string, teamId: number): string => {
      const trimmed = rawName.trim().slice(0, 32);
      if (trimmed) return trimmed;
      const teams = publicStateRef.current?.teams ?? defaultTeams;
      const team = teams.find((t) => t.id === teamId);
      const otherConnected =
        team?.connectedDevices.filter(
          (d) => d.connected && d.deviceId !== deviceId
        ).length ?? 0;
      return `Player ${Math.min(2, otherConnected + 1)}`;
    },
    [defaultTeams, deviceId]
  );

  const performJoin = useCallback(
    (session: StoredPlaySession, isAutoRejoin: boolean) => {
      if (rejoiningRef.current) return;
      rejoiningRef.current = true;
      if (!isAutoRejoin) {
        setSubmittingJoin(true);
        setJoinError(null);
      }

      const resolvedName = resolvePlayerName(
        session.playerName,
        session.teamId
      );

      socket.emit(
        'play:join',
        {
          teamId: session.teamId,
          roomPin: session.roomPin.trim(),
          playerName: resolvedName,
          deviceId,
        },
        (res) => {
          rejoiningRef.current = false;
          setSubmittingJoin(false);
          setRestoringSession(false);

          if (res.ok) {
            const confirmedSession: StoredPlaySession = {
              teamId: res.teamId ?? session.teamId,
              playerName: res.playerName ?? resolvedName,
              roomPin: session.roomPin.trim(),
            };
            sessionRef.current = confirmedSession;
            saveStoredPlaySession(confirmedSession);
            setJoinedSession(confirmedSession);
            setSelectedTeamId(confirmedSession.teamId);
            setPlayerNameInput(confirmedSession.playerName);
            setRoomPinInput(confirmedSession.roomPin);
            setJoinError(null);
            setKickedNotice(null);

            if (res.state) {
              applyPublicState(res.state);
            }
          } else {
            const errMsg = res.error || 'Unable to join team. Please try again.';
            if (isAutoRejoin) {
              clearStoredPlaySession();
              sessionRef.current = null;
              setJoinedSession(null);
              setSelectedTeamId(session.teamId);
              setPlayerNameInput(session.playerName);
              setRoomPinInput(session.roomPin);
              setJoinError(errMsg);
              // Keep team list updated on Join screen
              if (socket.connected) {
                socket.emit('display:join', (dispRes) => {
                  if (dispRes.ok && dispRes.state) {
                    applyPublicState(dispRes.state);
                  }
                });
              }
            } else {
              setJoinError(errMsg);
            }
          }
        }
      );
    },
    [applyPublicState, deviceId, resolvePlayerName, socket]
  );

  // Socket Event Wiring & Auto-Reconnect Recovery
  useEffect(() => {
    const handleConnect = () => {
      if (sessionRef.current) {
        performJoin(sessionRef.current, true);
      } else {
        setRestoringSession(false);
        socket.emit('display:join', (res) => {
          if (res.ok && res.state) {
            applyPublicState(res.state);
          }
        });
      }
    };

    const handlePublicState = (state: PublicGameState) => {
      applyPublicState(state);
    };

    const handleFalseStart = (payload: {
      cooldownUntil: number;
      durationMs: number;
      message: string;
    }) => {
      const now = Date.now();
      const duration = Math.max(250, payload.durationMs || FALSE_START_COOLDOWN_MS);
      lastFalseStartAtRef.current = now;
      triggerHaptic(200);
      setCooldownTotalMs(duration);
      setCooldownUntilMs(now + duration);
      setCooldownRemainingMs(duration);
      setFalseStartMessage(payload.message || 'Too early! Buzzer is locked.');
    };

    const handleKicked = (payload: { reason: string }) => {
      clearStoredPlaySession();
      sessionRef.current = null;
      prevWonBuzzRef.current = false;
      prevPendingLifelineRef.current = null;
      setJoinedSession(null);
      setRestoringSession(false);
      setSubmittingJoin(false);
      setJoinError(null);
      setLocalSubmittingLifeline(null);
      setKickedNotice(
        payload.reason || 'You were disconnected by the Quizmaster.'
      );
      triggerHaptic([100, 50, 100]);

      if (socket.connected) {
        socket.emit('display:join', (res) => {
          if (res.ok && res.state) {
            applyPublicState(res.state);
          }
        });
      }
    };

    socket.on('connect', handleConnect);
    socket.on('state:public', handlePublicState);
    socket.on('play:false_start', handleFalseStart);
    socket.on('play:kicked', handleKicked);

    if (socket.connected) {
      handleConnect();
    } else {
      socket.connect();
    }

    // Seamless recovery when phone wakes from lock screen or tab returns
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (!sessionRef.current) return;
      if (socket.connected) {
        performJoin(sessionRef.current, true);
      } else {
        socket.connect();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('state:public', handlePublicState);
      socket.off('play:false_start', handleFalseStart);
      socket.off('play:kicked', handleKicked);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [applyPublicState, performJoin, socket]);

  // Safety timeout so restoring spinner never hangs forever if server is offline
  useEffect(() => {
    if (!restoringSession) return;
    if (!connection.connected && connection.lastError) {
      setRestoringSession(false);
    }
  }, [connection.connected, connection.lastError, restoringSession]);

  // Smooth Local Mirrored Countdown Timer (100ms ticks between server broadcasts)
  useEffect(() => {
    if (!publicState?.timer.running) {
      setDisplayRemainingMs(publicState?.timer.remainingMs ?? 0);
      return;
    }

    const interval = window.setInterval(() => {
      const anchor = timerAnchorRef.current;
      if (!anchor.running) return;
      const elapsed = Date.now() - anchor.receivedAt;
      setDisplayRemainingMs(Math.max(0, anchor.remainingMs - elapsed));
    }, 100);

    return () => window.clearInterval(interval);
  }, [publicState?.timer.running, publicState?.timer.remainingMs]);

  // Smooth False-Start Cooldown Countdown Ring (50ms updates)
  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) {
      setCooldownRemainingMs(0);
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, cooldownUntilMs - Date.now());
      setCooldownRemainingMs(remaining);
      if (remaining <= 0) {
        setCooldownUntilMs(0);
      }
    };

    tick();
    const interval = window.setInterval(tick, 50);
    return () => window.clearInterval(interval);
  }, [cooldownUntilMs]);

  // User Actions
  const handleManualJoinSubmit = useCallback(() => {
    if (selectedTeamId === null) {
      setJoinError('Please select your team (1–6).');
      return;
    }
    const pin = roomPinInput.trim();
    if (pin.length !== 4) {
      setJoinError('Please enter the 4-digit Room PIN.');
      return;
    }
    void soundEngine.unlock();
    performJoin(
      {
        teamId: selectedTeamId,
        playerName: playerNameInput,
        roomPin: pin,
      },
      false
    );
  }, [performJoin, playerNameInput, roomPinInput, selectedTeamId]);

  const handleLeaveTeam = useCallback(() => {
    playLocalClick();
    socket.emit('play:leave', () => {
      // Leave ack handled locally below
    });
    clearStoredPlaySession();
    sessionRef.current = null;
    prevWonBuzzRef.current = false;
    prevPendingLifelineRef.current = null;
    setJoinedSession(null);
    setLocalSubmittingLifeline(null);
    setCooldownUntilMs(0);
    setCooldownRemainingMs(0);
    setJoinError(null);
    setKickedNotice(null);

    if (socket.connected) {
      socket.emit('display:join', (res) => {
        if (res.ok && res.state) {
          applyPublicState(res.state);
        }
      });
    }
  }, [applyPublicState, playLocalClick, socket]);

  const handleToggleClickSound = useCallback(() => {
    setClickSoundEnabled((prev) => {
      const next = !prev;
      saveClickSoundEnabled(next);
      soundEngine.setEnabled(next);
      if (next) {
        void soundEngine.unlock().then(() => {
          soundEngine.play('click');
        });
      }
      return next;
    });
  }, []);

  const handleBuzzPointerDown = useCallback(() => {
    triggerHaptic(60);
    playLocalClick();

    socket.emit(
      'play:buzz',
      { deviceId, clientTimeMs: Date.now() },
      (res) => {
        if (!res.ok && res.falseStart) {
          const now = Date.now();
          if (now - lastFalseStartAtRef.current > 350) {
            const estRemaining = res.cooldownUntil
              ? Math.max(
                  250,
                  Math.min(
                    FALSE_START_COOLDOWN_MS,
                    res.cooldownUntil - serverClockOffsetRef.current - now
                  )
                )
              : FALSE_START_COOLDOWN_MS;
            lastFalseStartAtRef.current = now;
            triggerHaptic(200);
            setCooldownTotalMs(FALSE_START_COOLDOWN_MS);
            setCooldownUntilMs(now + estRemaining);
            setCooldownRemainingMs(estRemaining);
            setFalseStartMessage(res.error || 'Too early! Buzzer is locked.');
          }
        }
      }
    );
  }, [deviceId, playLocalClick, socket]);

  const handleRequestLifeline = useCallback(
    (lifelineId: LifelineId) => {
      triggerHaptic(45);
      playLocalClick();
      setLocalSubmittingLifeline(lifelineId);

      socket.emit('play:lifeline_request', { deviceId, lifelineId }, (res) => {
        if (!res.ok) {
          setLocalSubmittingLifeline(null);
          showToast(
            'error',
            res.error || 'Could not send lifeline request to Host.'
          );
        } else {
          showToast(
            'info',
            `${LIFELINE_LABELS[lifelineId]} requested — waiting for Quizmaster approval.`
          );
        }
      });
    },
    [deviceId, playLocalClick, showToast, socket]
  );

  // Restoring Saved Session Screen
  if (restoringSession && !joinedSession) {
    return (
      <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-broadcast-navy border border-broadcast-gold/40 flex items-center justify-center shadow-gold-glow">
          <Loader2 className="w-7 h-7 text-broadcast-gold animate-spin" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold gold-text-gradient">
            ONE | Aayirathil Oruvan
          </h1>
          <p className="text-sm text-slate-300">
            Reconnecting to your team console...
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearStoredPlaySession();
            sessionRef.current = null;
            setRestoringSession(false);
          }}
          className="text-xs text-slate-400 underline hover:text-slate-200 pt-2"
        >
          Cancel and choose another team
        </button>
      </div>
    );
  }

  // Join Screen (Not yet joined)
  const teamsList = publicState?.teams ?? defaultTeams;
  if (!joinedSession || !publicState) {
    return (
      <JoinScreen
        teams={teamsList}
        deviceId={deviceId}
        selectedTeamId={selectedTeamId}
        onSelectTeam={(id) => {
          setSelectedTeamId(id);
          setJoinError(null);
        }}
        playerName={playerNameInput}
        onPlayerNameChange={(val) => {
          setPlayerNameInput(val);
          setJoinError(null);
        }}
        roomPin={roomPinInput}
        onRoomPinChange={(val) => {
          setRoomPinInput(val);
          setJoinError(null);
        }}
        submitting={submittingJoin}
        error={joinError}
        kickedNotice={kickedNotice}
        onDismissKickedNotice={() => setKickedNotice(null)}
        connection={connection}
        showTitle={publicState?.showTitle}
        onSubmit={handleManualJoinSubmit}
      />
    );
  }

  const myTeam =
    publicState.teams.find((t) => t.id === joinedSession.teamId) ??
    publicState.teams[0];

  if (!myTeam) {
    return null;
  }

  const showQuestionMirror =
    publicState.showQuestionOnPlay &&
    Boolean(publicState.activeQuestion) &&
    publicState.roundMode !== 'results';

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col">
      {/* Live Team Status Header */}
      <PlayHeader
        team={myTeam}
        playerName={joinedSession.playerName}
        connection={connection}
        wakeLock={wakeLock}
        clickSoundEnabled={clickSoundEnabled}
        onToggleClickSound={handleToggleClickSound}
        onConfirmLeave={handleLeaveTeam}
      />

      {/* Toast Notification Banner */}
      {toast && (
        <div className="w-full max-w-xl mx-auto px-3.5 pt-3">
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-sm shadow-lg ${
              toast.tone === 'error'
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-100'
                : toast.tone === 'warning'
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-100'
                  : toast.tone === 'success'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100'
                    : 'border-broadcast-electric/50 bg-broadcast-electric/15 text-sky-100'
            }`}
          >
            {toast.tone === 'error' || toast.tone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="p-0.5 rounded hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Live Stage Area */}
      <main className="flex-1 w-full max-w-xl mx-auto px-3.5 py-3 flex flex-col gap-3.5">
        {/* Optional Question Mirror */}
        {showQuestionMirror && publicState.activeQuestion && (
          <QuestionMirror
            question={publicState.activeQuestion}
            answerRevealed={publicState.answerRevealed}
            mediaPlayback={publicState.mediaPlayback}
            audiencePoll={publicState.audiencePoll}
          />
        )}

        {/* Active Round Mode Surface */}
        {publicState.roundMode === 'standby' && (
          <StandbyView
            myTeam={myTeam}
            deviceId={deviceId}
            showTitle={publicState.showTitle}
          />
        )}

        {publicState.roundMode === 'buzzer' && (
          <BuzzerPanel
            myTeam={myTeam}
            deviceId={deviceId}
            buzzerStatus={publicState.buzzerStatus}
            buzzQueue={publicState.buzzQueue}
            activeBuzzTeamId={publicState.activeBuzzTeamId}
            timer={publicState.timer}
            displayRemainingMs={displayRemainingMs}
            cooldownRemainingMs={cooldownRemainingMs}
            cooldownTotalMs={cooldownTotalMs}
            falseStartMessage={falseStartMessage}
            connected={connection.connected}
            onBuzzPointerDown={handleBuzzPointerDown}
          />
        )}

        {publicState.roundMode === 'lifeline' && (
          <LifelinePanel
            myTeam={myTeam}
            teams={publicState.teams}
            hotSeatTeamId={publicState.hotSeatTeamId}
            pendingLifelineRequest={publicState.pendingLifelineRequest}
            localSubmittingLifeline={localSubmittingLifeline}
            timer={publicState.timer}
            displayRemainingMs={displayRemainingMs}
            audiencePoll={publicState.audiencePoll}
            connected={connection.connected}
            onRequestLifeline={handleRequestLifeline}
          />
        )}

        {publicState.roundMode === 'results' && (
          <ResultsView
            myTeam={myTeam}
            teams={publicState.teams}
            showTitle={publicState.showTitle}
          />
        )}
      </main>
    </div>
  );
}
