import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicGameState, SfxCue } from '@shared/types';
import { getSharedSocket, useSocketConnection } from '../lib/socket';
import { soundEngine } from '../lib/soundEngine';
import { BroadcastHeader } from '../components/display/BroadcastHeader';
import { BroadcastOverlays } from '../components/display/BroadcastOverlays';
import { DisplayStyles } from '../components/display/DisplayStyles';
import { PodiumStage } from '../components/display/PodiumStage';
import { QuestionStage } from '../components/display/QuestionStage';
import { ScoreboardStrip } from '../components/display/ScoreboardStrip';
import { StageAudioControl } from '../components/display/StageAudioControl';
import { StandbyStage } from '../components/display/StandbyStage';
import { useSmoothTimer } from '../components/display/useSmoothTimer';

export default function DisplayPage() {
  const socket = useMemo(() => getSharedSocket(), []);
  const connection = useSocketConnection(socket);

  const [gameState, setGameState] = useState<PublicGameState | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() =>
    soundEngine.isUnlocked()
  );
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [audioVolume, setAudioVolume] = useState<number>(() =>
    soundEngine.getVolume()
  );

  const audioEnabledRef = useRef<boolean>(false);
  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  // Keep soundEngine muted until user clicks to unlock Stage Display SFX
  useEffect(() => {
    soundEngine.setEnabled(audioUnlocked && audioEnabled);
    return () => {
      soundEngine.stopSuspense();
    };
  }, [audioUnlocked, audioEnabled]);

  const handleUnlockAndEnable = useCallback(async () => {
    const ok = await soundEngine.unlock();
    if (ok) {
      soundEngine.setVolume(audioVolume);
      soundEngine.setEnabled(true);
      setAudioUnlocked(true);
      setAudioEnabled(true);
    }
  }, [audioVolume]);

  const handleToggleAudioEnabled = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    setAudioVolume(vol);
    soundEngine.setVolume(vol);
    if (vol > 0 && !audioEnabledRef.current) {
      setAudioEnabled(true);
      soundEngine.setEnabled(true);
    }
  }, []);

  // Connect, emit display:join on connect/reconnect, subscribe to state:public & sfx:play
  useEffect(() => {
    const joinDisplay = () => {
      socket.emit('display:join', (res) => {
        if (res?.ok && res.state) {
          setGameState(res.state);
        }
      });
    };

    const onPublicState = (nextState: PublicGameState) => {
      setGameState(nextState);
    };

    const onSfxPlay = (payload: { cue: SfxCue; timestamp: number }) => {
      if (!audioEnabledRef.current || !soundEngine.isUnlocked()) return;
      soundEngine.play(payload.cue);
    };

    socket.on('connect', joinDisplay);
    socket.on('state:public', onPublicState);
    socket.on('sfx:play', onSfxPlay);

    if (socket.connected) {
      joinDisplay();
    }

    return () => {
      socket.off('connect', joinDisplay);
      socket.off('state:public', onPublicState);
      socket.off('sfx:play', onSfxPlay);
    };
  }, [socket]);

  const remainingMs = useSmoothTimer(gameState?.timer);

  const roundMode = gameState?.roundMode ?? 'standby';
  const isPodiumView =
    roundMode === 'results' || gameState?.overlay.type === 'podium';

  const hotSeatTeam = useMemo(() => {
    if (!gameState || gameState.hotSeatTeamId === null) return null;
    return (
      gameState.teams.find((t) => t.id === gameState.hotSeatTeamId) ?? null
    );
  }, [gameState]);

  const activeBuzzTeam = useMemo(() => {
    if (!gameState || gameState.activeBuzzTeamId === null) return null;
    return (
      gameState.teams.find((t) => t.id === gameState.activeBuzzTeamId) ?? null
    );
  }, [gameState]);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-broadcast-obsidian text-slate-100">
      <DisplayStyles />

      {/* Atmospheric Broadcast Studio Background Lighting */}
      <div className="pointer-events-none fixed inset-0 z-0 broadcast-grid-bg" />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 46% at 50% 0%, rgba(46, 139, 255, 0.16) 0%, transparent 62%), radial-gradient(ellipse 52% 42% at 50% 100%, rgba(245, 184, 46, 0.12) 0%, transparent 65%)',
        }}
      />

      {/* Discreet Top-Right Stage Audio Control */}
      <StageAudioControl
        unlocked={audioUnlocked}
        enabled={audioEnabled}
        volume={audioVolume}
        onUnlockAndEnable={handleUnlockAndEnable}
        onToggleEnabled={handleToggleAudioEnabled}
        onVolumeChange={handleVolumeChange}
      />

      {/* Subtle Reconnecting Indicator (only visible if socket drops) */}
      {!connection.connected && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-amber-400/40 bg-broadcast-obsidian/90 px-3 py-1 text-[11px] font-semibold text-amber-300 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
          <span>Syncing Stage Feed…</span>
        </div>
      )}

      {/* Broadcast Header Watermark */}
      <BroadcastHeader
        roundMode={isPodiumView ? 'results' : roundMode}
        activeQuestion={gameState?.activeQuestion ?? null}
        hotSeatTeam={hotSeatTeam}
        showTitle={gameState?.showTitle}
        reserveAudioPillSpace={!audioUnlocked}
      />

      {/* Main Stage Canvas */}
      <main className="relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden">
        {isPodiumView && gameState ? (
          <PodiumStage teams={gameState.teams} />
        ) : roundMode === 'standby' || !gameState ? (
          <StandbyStage />
        ) : (
          <QuestionStage
            roundMode={gameState.roundMode}
            buzzerStatus={gameState.buzzerStatus}
            activeQuestion={gameState.activeQuestion}
            answerRevealed={gameState.answerRevealed}
            hotSeatTeam={hotSeatTeam}
            activeBuzzTeam={activeBuzzTeam}
            timer={gameState.timer}
            remainingMs={remainingMs}
            mediaPlayback={gameState.mediaPlayback}
          />
        )}
      </main>

      {/* Bottom Live 6-Team Scoreboard Strip (Always visible on Standby / Lifeline / Buzzer) */}
      {!isPodiumView && gameState && gameState.teams.length > 0 && (
        <ScoreboardStrip
          teams={gameState.teams}
          roundMode={gameState.roundMode}
          hotSeatTeamId={gameState.hotSeatTeamId}
          activeBuzzTeamId={gameState.activeBuzzTeamId}
        />
      )}

      {/* Dramatic Full-Screen Broadcast Overlays (Buzz / Audience Poll / Meet a Friend) */}
      {gameState && !isPodiumView && (
        <BroadcastOverlays state={gameState} remainingMs={remainingMs} />
      )}
    </div>
  );
}
