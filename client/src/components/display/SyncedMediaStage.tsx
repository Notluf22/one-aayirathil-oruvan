import { useEffect, useRef } from 'react';
import { Music2, Volume2, VolumeX } from 'lucide-react';
import type { MediaPlaybackState, QuestionMedia } from '@shared/types';

interface SyncedMediaStageProps {
  media: QuestionMedia;
  playback: MediaPlaybackState;
}

const EQUALIZER_BARS = [
  { delay: '0.00s', duration: '0.72s', height: '78%' },
  { delay: '0.18s', duration: '0.94s', height: '100%' },
  { delay: '0.32s', duration: '0.68s', height: '66%' },
  { delay: '0.12s', duration: '0.88s', height: '92%' },
  { delay: '0.41s', duration: '0.76s', height: '84%' },
  { delay: '0.07s', duration: '0.91s', height: '98%' },
  { delay: '0.26s', duration: '0.70s', height: '72%' },
  { delay: '0.35s', duration: '0.84s', height: '88%' },
  { delay: '0.15s', duration: '0.79s', height: '95%' },
  { delay: '0.29s', duration: '0.66s', height: '64%' },
  { delay: '0.05s', duration: '0.92s', height: '90%' },
  { delay: '0.22s', duration: '0.75s', height: '80%' },
];

export function SyncedMediaStage({ media, playback }: SyncedMediaStageProps) {
  const mediaElRef = useRef<HTMLMediaElement | null>(null);
  const lastRestartTokenRef = useRef<number>(playback.restartToken);

  // Reset restart tracker when media asset changes
  useEffect(() => {
    lastRestartTokenRef.current = playback.restartToken;
  }, [media.url]);

  // Sync mute state
  useEffect(() => {
    const el = mediaElRef.current;
    if (!el) return;
    el.muted = playback.muted;
  }, [playback.muted, media.url]);

  // Sync restart token
  useEffect(() => {
    const el = mediaElRef.current;
    if (!el) return;
    if (playback.restartToken !== lastRestartTokenRef.current) {
      lastRestartTokenRef.current = playback.restartToken;
      try {
        el.currentTime = 0;
      } catch {
        // ignore if media metadata not loaded yet
      }
      if (playback.playing) {
        void el.play().catch(() => {});
      }
    }
  }, [playback.restartToken, playback.playing]);

  // Sync play/pause state
  useEffect(() => {
    const el = mediaElRef.current;
    if (!el) return;
    el.muted = playback.muted;
    if (playback.playing) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [playback.playing, playback.muted, media.url]);

  if (!playback.visible) {
    return null;
  }

  if (media.type === 'image') {
    return (
      <div className="flex items-center justify-center">
        <div className="relative overflow-hidden rounded-2xl border border-broadcast-gold/35 bg-broadcast-obsidian/80 p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
          <img
            src={media.url}
            alt="Question visual clue"
            className="max-h-[25vh] w-auto max-w-[62vw] rounded-xl object-contain"
          />
        </div>
      </div>
    );
  }

  if (media.type === 'video') {
    return (
      <div className="flex items-center justify-center">
        <div className="relative overflow-hidden rounded-2xl border border-broadcast-electric/45 bg-black shadow-[0_16px_48px_rgba(0,0,0,0.75)]">
          <video
            key={media.url}
            ref={(node) => {
              mediaElRef.current = node;
            }}
            src={media.url}
            playsInline
            muted={playback.muted}
            className="max-h-[26vh] w-auto max-w-[60vw] rounded-xl object-contain"
          />
          {playback.muted && (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-slate-300 backdrop-blur-sm">
              <VolumeX className="h-3.5 w-3.5 text-amber-400" />
              <span>Muted</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Audio player with broadcast equalizer bars
  return (
    <div className="flex items-center justify-center">
      <audio
        key={media.url}
        ref={(node) => {
          mediaElRef.current = node;
        }}
        src={media.url}
        muted={playback.muted}
        preload="auto"
      />
      <div className="flex items-center gap-6 rounded-2xl border border-broadcast-electric/40 bg-gradient-to-r from-broadcast-navy/95 via-broadcast-panel/95 to-broadcast-navy/95 px-7 py-3.5 shadow-[0_12px_36px_rgba(46,139,255,0.2)]">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
              playback.playing
                ? 'border-broadcast-gold/60 bg-broadcast-gold/15 text-broadcast-gold-light shadow-[0_0_20px_rgba(245,184,46,0.3)]'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
          >
            {playback.muted ? (
              <VolumeX className="h-5 w-5 text-slate-400" />
            ) : playback.playing ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <Music2 className="h-5 w-5" />
            )}
          </div>
          <div className="text-left">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-broadcast-gold-light">
              Audio Clue
            </div>
            <div className="text-xs font-medium text-slate-300">
              {playback.playing
                ? playback.muted
                  ? 'Playing (Muted)'
                  : 'Now Playing'
                : 'Standby'}
            </div>
          </div>
        </div>

        {/* Animated Broadcast Equalizer Bars */}
        <div className="flex h-11 items-end gap-1.5">
          {EQUALIZER_BARS.map((bar, idx) => (
            <div
              key={idx}
              className={`w-2 rounded-full transition-opacity duration-300 ${
                playback.playing
                  ? 'display-eq-bar bg-gradient-to-t from-broadcast-electric via-sky-300 to-broadcast-gold-light opacity-100'
                  : 'bg-slate-600/60 opacity-50'
              }`}
              style={{
                height: playback.playing ? bar.height : '26%',
                animationDelay: bar.delay,
                animationDuration: bar.duration,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
