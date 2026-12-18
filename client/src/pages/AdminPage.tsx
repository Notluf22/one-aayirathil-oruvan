import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import type {
  ActionResult,
  AdminGameState,
  LifelineId,
  LifelineStatus,
  MediaPlaybackState,
  Question,
  QuestionBank,
  RoundMode,
  SfxCue,
  ShowSettings,
} from '@shared/types';
import {
  ADMIN_TOKEN_STORAGE_KEY,
  createAppSocket,
  useSocketConnection,
  type AppSocket,
} from '../lib/socket';
import { soundEngine } from '../lib/soundEngine';
import { AdminHeader, type AdminTab } from '../components/admin/AdminHeader';
import { AdminLoginGate } from '../components/admin/AdminLoginGate';
import { KeyboardShortcutsModal } from '../components/admin/KeyboardShortcutsModal';
import { LanQrModal } from '../components/admin/LanQrModal';
import { LiveStageCenter } from '../components/admin/LiveStageCenter';
import { QuestionBankTab } from '../components/admin/QuestionBankTab';
import { QuestionPanel } from '../components/admin/QuestionPanel';
import { ScoreboardPanel } from '../components/admin/ScoreboardPanel';
import { SettingsBackupTab } from '../components/admin/SettingsBackupTab';

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Verify saved token on mount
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
            Verifying Quizmaster studio session...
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

  return (
    <AdminStudioConsole
      adminToken={token}
      onLogout={handleLogout}
    />
  );
}

interface AdminStudioConsoleProps {
  adminToken: string;
  onLogout: (reason?: string) => void;
}

function AdminStudioConsole({
  adminToken,
  onLogout,
}: AdminStudioConsoleProps) {
  // Stable socket created for this authenticated session
  const [socket] = useState<AppSocket>(() =>
    createAppSocket({ adminToken, autoConnect: true })
  );
  const connection = useSocketConnection(socket);

  const [state, setState] = useState<AdminGameState | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('live');
  const [qrOpen, setQrOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Dual-audio local SFX monitor controls
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() =>
    soundEngine.isEnabled()
  );
  const [sfxVolume, setSfxVolume] = useState<number>(() =>
    soundEngine.getVolume()
  );
  const [suspensePlaying, setSuspensePlaying] = useState(false);

  const sfxEnabledRef = useRef(sfxEnabled);
  sfxEnabledRef.current = sfxEnabled;

  // Toast feedback
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), kind, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Unlock Web Audio context on first user interaction when SFX enabled
  useEffect(() => {
    const unlockOnce = () => {
      if (sfxEnabledRef.current) {
        void soundEngine.unlock();
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Socket lifecycle & admin room subscription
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

    const onSfxPlay = (payload: { cue: SfxCue; timestamp: number }) => {
      if (payload.cue === 'suspense_start') {
        setSuspensePlaying(true);
      } else if (payload.cue === 'suspense_stop') {
        setSuspensePlaying(false);
      }
      if (sfxEnabledRef.current) {
        soundEngine.play(payload.cue);
      }
    };

    const onFalseStart = (alert: { teamName: string; playerName: string }) => {
      notify(
        'error',
        `False start by ${alert.teamName} (${alert.playerName})`
      );
    };

    const onLifelineRequest = (req: {
      teamName: string;
      playerName: string;
      lifelineId: LifelineId;
    }) => {
      notify(
        'success',
        `Lifeline request: ${req.teamName} (${req.playerName})`
      );
    };

    socket.on('connect', joinAdmin);
    socket.on('state:admin', onStateAdmin);
    socket.on('sfx:play', onSfxPlay);
    socket.on('admin:false_start_alert', onFalseStart);
    socket.on('admin:lifeline_request', onLifelineRequest);

    if (socket.connected) {
      joinAdmin();
    }

    return () => {
      socket.off('connect', joinAdmin);
      socket.off('state:admin', onStateAdmin);
      socket.off('sfx:play', onSfxPlay);
      socket.off('admin:false_start_alert', onFalseStart);
      socket.off('admin:lifeline_request', onLifelineRequest);
      soundEngine.stopSuspense();
      socket.disconnect();
    };
  }, [socket, adminToken, onLogout, notify]);

  // Smooth local timer interpolation synced to server state
  const [displayRemainingMs, setDisplayRemainingMs] = useState(0);
  const timerAnchorRef = useRef<{ remainingMs: number; at: number }>({
    remainingMs: 0,
    at: Date.now(),
  });

  useEffect(() => {
    if (!state) return;
    timerAnchorRef.current = {
      remainingMs: state.timer.remainingMs,
      at: performance.now(),
    };
    setDisplayRemainingMs(state.timer.remainingMs);

    if (!state.timer.running) return;

    const id = window.setInterval(() => {
      const elapsed = performance.now() - timerAnchorRef.current.at;
      setDisplayRemainingMs(
        Math.max(0, timerAnchorRef.current.remainingMs - elapsed)
      );
    }, 50);

    return () => window.clearInterval(id);
  }, [state?.timer.remainingMs, state?.timer.running, state?.lastUpdated]);

  // Action ack helper
  const handleAck = useCallback(
    (successMsg?: string) => (res?: ActionResult) => {
      if (!res) return;
      if (!res.ok) {
        notify('error', res.error || 'Action failed');
      } else if (successMsg) {
        notify('success', successMsg);
      }
    },
    [notify]
  );

  // Studio actions
  const handleRoundModeChange = useCallback(
    (mode: RoundMode) => {
      socket.emit('admin:set_round_mode', { mode }, handleAck());
    },
    [socket, handleAck]
  );

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) {
        void soundEngine.unlock();
      } else {
        setSuspensePlaying(false);
      }
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    setSfxVolume(vol);
    soundEngine.setVolume(vol);
  }, []);

  const handlePushQuestion = useCallback(
    (questionId: string, armBuzzer = false) => {
      socket.emit(
        'admin:push_question',
        { questionId, armBuzzer },
        handleAck(armBuzzer ? 'Question pushed & buzzers armed' : 'Question live on display')
      );
    },
    [socket, handleAck]
  );

  const handleRevealAnswer = useCallback(() => {
    socket.emit('admin:reveal_answer', handleAck('Answer revealed on display'));
  }, [socket, handleAck]);

  const handleClearQuestion = useCallback(() => {
    socket.emit('admin:clear_question', handleAck('Stage display cleared'));
  }, [socket, handleAck]);

  const handleToggleMirrorOnPlay = useCallback(
    (showQuestionOnPlay: boolean) => {
      socket.emit(
        'admin:update_settings',
        { showQuestionOnPlay },
        handleAck(
          showQuestionOnPlay
            ? 'Questions mirrored on /play'
            : 'Questions hidden on /play'
        )
      );
    },
    [socket, handleAck]
  );

  const handleMediaControl = useCallback(
    (
      payload: Partial<Pick<MediaPlaybackState, 'visible' | 'playing' | 'muted'>> & {
        restart?: boolean;
      }
    ) => {
      socket.emit('admin:media_control', payload, handleAck());
    },
    [socket, handleAck]
  );

  const handleArmBuzzer = useCallback(() => {
    socket.emit('admin:arm_buzzer', handleAck());
  }, [socket, handleAck]);

  const handleLockBuzzer = useCallback(() => {
    socket.emit('admin:lock_buzzer', handleAck());
  }, [socket, handleAck]);

  const handleResetBuzzer = useCallback(() => {
    socket.emit(
      'admin:reset_buzzer',
      { unlockAll: true, rearm: false },
      handleAck()
    );
  }, [socket, handleAck]);

  const handlePassToNextBuzzer = useCallback(() => {
    socket.emit('admin:pass_to_next_buzzer', handleAck());
  }, [socket, handleAck]);

  const handleMarkCorrect = useCallback(
    (teamId: number) => {
      socket.emit('admin:mark_correct', { teamId }, handleAck('Marked Correct'));
    },
    [socket, handleAck]
  );

  const handleMarkWrong = useCallback(
    (teamId: number) => {
      socket.emit('admin:mark_wrong', { teamId }, handleAck('Marked Wrong'));
    },
    [socket, handleAck]
  );

  const handleSetHotSeat = useCallback(
    (teamId: number | null) => {
      socket.emit('admin:set_hot_seat', { teamId }, handleAck());
    },
    [socket, handleAck]
  );

  const handleApproveLifeline = useCallback(
    (requestId: string) => {
      socket.emit(
        'admin:approve_lifeline_request',
        { requestId },
        handleAck('Lifeline approved & activated')
      );
    },
    [socket, handleAck]
  );

  const handleDenyLifeline = useCallback(
    (requestId: string) => {
      socket.emit(
        'admin:deny_lifeline_request',
        { requestId },
        handleAck('Lifeline request denied')
      );
    },
    [socket, handleAck]
  );

  const handleDismissFalseStarts = useCallback(() => {
    socket.emit('admin:dismiss_false_starts', handleAck());
  }, [socket, handleAck]);

  const handleUpdateAudiencePoll = useCallback(
    (payload: {
      percentages?: { A: number; B: number; C: number; D: number };
      showChartOnDisplay?: boolean;
    }) => {
      socket.emit('admin:update_audience_poll', payload, handleAck());
    },
    [socket, handleAck]
  );

  const handleDismissLifeline = useCallback(() => {
    socket.emit(
      'admin:dismiss_lifeline',
      handleAck('Lifeline completed & marked used')
    );
  }, [socket, handleAck]);

  const handleTimerSet = useCallback(
    (durationSec: number) => {
      socket.emit(
        'admin:timer_set',
        { durationSec, label: 'Question Timer', mode: 'question', autoStart: false },
        handleAck()
      );
    },
    [socket, handleAck]
  );

  const handleTimerStart = useCallback(() => {
    socket.emit('admin:timer_start', handleAck());
  }, [socket, handleAck]);

  const handleTimerPause = useCallback(() => {
    socket.emit('admin:timer_pause', handleAck());
  }, [socket, handleAck]);

  const handleTimerReset = useCallback(() => {
    socket.emit('admin:timer_reset', handleAck());
  }, [socket, handleAck]);

  const handleTimerAdd = useCallback(
    (deltaSec: number) => {
      socket.emit('admin:timer_add', { deltaSec }, handleAck());
    },
    [socket, handleAck]
  );

  const handleTriggerSfx = useCallback(
    (cue: SfxCue) => {
      if (sfxEnabledRef.current) {
        void soundEngine.unlock();
      }
      socket.emit('admin:sfx_trigger', { cue }, handleAck());
    },
    [socket, handleAck]
  );

  const handleUndo = useCallback(() => {
    socket.emit('admin:undo', handleAck('Undid last action'));
  }, [socket, handleAck]);

  const handleAdjustScore = useCallback(
    (teamId: number, delta: number) => {
      socket.emit('admin:adjust_score', { teamId, delta }, handleAck());
    },
    [socket, handleAck]
  );

  const handleToggleLockout = useCallback(
    (teamId: number, lockedOut: boolean) => {
      socket.emit('admin:toggle_team_lockout', { teamId, lockedOut }, handleAck());
    },
    [socket, handleAck]
  );

  const handleUpdateTeam = useCallback(
    (payload: { teamId: number; name?: string; zone?: string; color?: string }) => {
      socket.emit('admin:update_team', payload, handleAck('Team updated'));
    },
    [socket, handleAck]
  );

  const handleKickDevice = useCallback(
    (teamId: number, deviceId: string) => {
      socket.emit(
        'admin:kick_device',
        { teamId, deviceId },
        handleAck('Device disconnected')
      );
    },
    [socket, handleAck]
  );

  const handleSetLifelineStatus = useCallback(
    (teamId: number, lifelineId: LifelineId, status: LifelineStatus) => {
      socket.emit(
        'admin:set_lifeline_status',
        { teamId, lifelineId, status },
        handleAck()
      );
    },
    [socket, handleAck]
  );

  const handleActivateLifeline = useCallback(
    (teamId: number, lifelineId: LifelineId) => {
      socket.emit(
        'admin:activate_lifeline',
        { teamId, lifelineId },
        handleAck('Lifeline activated')
      );
    },
    [socket, handleAck]
  );

  const handleAddQuestion = useCallback(
    (payload: Omit<Question, 'id'>) =>
      new Promise<boolean>((resolve) => {
        socket.emit('admin:question_add', payload, (res) => {
          if (res.ok) {
            notify('success', 'Question added to bank');
            resolve(true);
          } else {
            notify('error', res.error || 'Failed to add question');
            resolve(false);
          }
        });
      }),
    [socket, notify]
  );

  const handleUpdateQuestion = useCallback(
    (payload: Question) =>
      new Promise<boolean>((resolve) => {
        socket.emit('admin:question_update', payload, (res) => {
          if (res.ok) {
            notify('success', 'Question updated');
            resolve(true);
          } else {
            notify('error', res.error || 'Failed to update question');
            resolve(false);
          }
        });
      }),
    [socket, notify]
  );

  const handleDeleteQuestion = useCallback(
    (questionId: string) => {
      socket.emit(
        'admin:question_delete',
        { questionId },
        handleAck('Question deleted')
      );
    },
    [socket, handleAck]
  );

  const handleReorderQuestions = useCallback(
    (bank: QuestionBank, orderedIds: string[]) => {
      socket.emit('admin:question_reorder', { bank, orderedIds }, handleAck());
    },
    [socket, handleAck]
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<ShowSettings>) =>
      new Promise<boolean>((resolve) => {
        socket.emit('admin:update_settings', partial, (res) => {
          if (res.ok) {
            notify('success', 'Show settings saved');
            resolve(true);
          } else {
            notify('error', res.error || 'Failed to save settings');
            resolve(false);
          }
        });
      }),
    [socket, notify]
  );

  const handleLoadSampleData = useCallback(() => {
    socket.emit(
      'admin:load_sample_data',
      handleAck('Official show questions loaded (73 questions)')
    );
  }, [socket, handleAck]);

  const handleResetShow = useCallback(
    (options: {
      resetScores: boolean;
      resetLifelines: boolean;
      clearDevices: boolean;
    }) => {
      socket.emit('admin:reset_show', options, handleAck('Show state reset'));
    },
    [socket, handleAck]
  );

  // Global Keyboard Shortcuts (Live Control tab, no modal, outside form inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!state) return;
      if (activeTab !== 'live' || qrOpen || shortcutsOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (state.buzzerStatus === 'locked') {
          handleArmBuzzer();
        } else {
          handleResetBuzzer();
        }
        return;
      }

      if (e.key === 'Enter') {
        if (state.activeQuestionFull && !state.answerRevealed) {
          e.preventDefault();
          handleRevealAnswer();
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'p') {
        e.preventDefault();
        if (state.timer.running) {
          handleTimerPause();
        } else {
          handleTimerStart();
        }
        return;
      }

      if (lower === 'c') {
        const teamId = state.activeBuzzTeamId ?? state.hotSeatTeamId;
        if (teamId !== null) {
          e.preventDefault();
          handleMarkCorrect(teamId);
        }
        return;
      }

      if (lower === 'w') {
        const teamId = state.activeBuzzTeamId ?? state.hotSeatTeamId;
        if (teamId !== null) {
          e.preventDefault();
          handleMarkWrong(teamId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    state,
    activeTab,
    qrOpen,
    shortcutsOpen,
    handleArmBuzzer,
    handleResetBuzzer,
    handleRevealAnswer,
    handleTimerPause,
    handleTimerStart,
    handleMarkCorrect,
    handleMarkWrong,
  ]);

  if (!state) {
    return (
      <div className="min-h-screen broadcast-grid-bg text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-8 h-8 text-broadcast-electric-light animate-spin" />
          <div className="text-sm font-bold text-white">
            Connecting to Live Quiz Engine...
          </div>
          <div className="text-xs text-slate-400">
            {connection.lastError
              ? `Socket error: ${connection.lastError}`
              : 'Subscribing to real-time show state'}
          </div>
        </div>
      </div>
    );
  }

  const pendingLifelineCount = state.lifelineRequests.filter(
    (r) => r.status === 'pending'
  ).length;

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col">
      <AdminHeader
        showTitle={state.settings.showTitle}
        roundMode={state.roundMode}
        roomPin={state.settings.roomPin}
        connection={connection}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onRoundModeChange={handleRoundModeChange}
        sfxEnabled={sfxEnabled}
        sfxVolume={sfxVolume}
        onToggleSfx={handleToggleSfx}
        onVolumeChange={handleVolumeChange}
        onOpenQr={() => setQrOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onLogout={() => onLogout()}
        pendingLifelineCount={pendingLifelineCount}
        questionCount={state.questions.length}
      />

      <main className="flex-1">
        {activeTab === 'live' && (
          <div className="p-3 lg:p-4 max-w-[1920px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
            {/* Left Column — Active Question & Quick Queue */}
            <div className="xl:col-span-4 min-w-0">
              <QuestionPanel
                state={state}
                onPushQuestion={handlePushQuestion}
                onRevealAnswer={handleRevealAnswer}
                onClearQuestion={handleClearQuestion}
                onToggleMirrorOnPlay={handleToggleMirrorOnPlay}
                onMediaControl={handleMediaControl}
              />
            </div>

            {/* Center Column — Buzzers, Lifelines, Timer & Soundboard */}
            <div className="xl:col-span-4 min-w-0">
              <LiveStageCenter
                state={state}
                displayRemainingMs={displayRemainingMs}
                suspensePlaying={suspensePlaying}
                onApproveLifelineRequest={handleApproveLifeline}
                onDenyLifelineRequest={handleDenyLifeline}
                onDismissFalseStarts={handleDismissFalseStarts}
                onArmBuzzer={handleArmBuzzer}
                onLockBuzzer={handleLockBuzzer}
                onResetBuzzer={handleResetBuzzer}
                onPassToNextBuzzer={handlePassToNextBuzzer}
                onMarkCorrect={handleMarkCorrect}
                onMarkWrong={handleMarkWrong}
                onSetHotSeat={handleSetHotSeat}
                onUpdateAudiencePoll={handleUpdateAudiencePoll}
                onDismissLifeline={handleDismissLifeline}
                onTimerSet={handleTimerSet}
                onTimerStart={handleTimerStart}
                onTimerPause={handleTimerPause}
                onTimerReset={handleTimerReset}
                onTimerAdd={handleTimerAdd}
                onTriggerSfx={handleTriggerSfx}
              />
            </div>

            {/* Right Column — Scoreboard, Connection Monitor & 2 Lifelines */}
            <div className="xl:col-span-4 min-w-0">
              <ScoreboardPanel
                state={state}
                onUndo={handleUndo}
                onAdjustScore={handleAdjustScore}
                onToggleLockout={handleToggleLockout}
                onUpdateTeam={handleUpdateTeam}
                onKickDevice={handleKickDevice}
                onSetLifelineStatus={handleSetLifelineStatus}
                onActivateLifeline={handleActivateLifeline}
              />
            </div>
          </div>
        )}

        {activeTab === 'questions' && (
          <QuestionBankTab
            state={state}
            adminToken={adminToken}
            onAddQuestion={handleAddQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onReorderQuestions={handleReorderQuestions}
            onPushQuestion={(id) => {
              handlePushQuestion(id, false);
              setActiveTab('live');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsBackupTab
            state={state}
            adminToken={adminToken}
            onUpdateSettings={handleUpdateSettings}
            onLoadSampleData={handleLoadSampleData}
            onResetShow={handleResetShow}
            onNotify={notify}
          />
        )}
      </main>

      {/* Modals */}
      <LanQrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        roomPin={state.settings.roomPin}
      />
      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-broadcast-card flex items-center gap-2.5 text-xs font-bold backdrop-blur-md ${
            toast.kind === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
              : 'bg-rose-950/95 border-rose-500/60 text-rose-100'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
