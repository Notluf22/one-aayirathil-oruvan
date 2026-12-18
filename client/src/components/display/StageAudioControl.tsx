import { Volume2, VolumeX } from 'lucide-react';

interface StageAudioControlProps {
  unlocked: boolean;
  enabled: boolean;
  volume: number;
  onUnlockAndEnable: () => void;
  onToggleEnabled: () => void;
  onVolumeChange: (volume: number) => void;
}

export function StageAudioControl({
  unlocked,
  enabled,
  volume,
  onUnlockAndEnable,
  onToggleEnabled,
  onVolumeChange,
}: StageAudioControlProps) {
  if (!unlocked) {
    return (
      <div className="fixed top-3 right-4 z-50">
        <button
          type="button"
          onClick={onUnlockAndEnable}
          className="group flex items-center gap-2 rounded-full border border-broadcast-gold/40 bg-broadcast-navy/90 px-3.5 py-1.5 text-xs font-medium text-broadcast-gold-light shadow-lg backdrop-blur-md transition-all hover:border-broadcast-gold hover:bg-broadcast-panel hover:shadow-gold-glow focus:outline-none"
        >
          <VolumeX className="h-3.5 w-3.5 text-broadcast-gold transition-transform group-hover:scale-110" />
          <span>Stage SFX: Muted — Click to Enable</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-3 right-4 z-50 group">
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-broadcast-navy/75 px-2.5 py-1.5 backdrop-blur-md opacity-20 transition-all duration-300 hover:opacity-100 hover:border-broadcast-gold/40 focus-within:opacity-100">
        <button
          type="button"
          onClick={onToggleEnabled}
          aria-label={enabled ? 'Mute Stage SFX' : 'Unmute Stage SFX'}
          className="flex items-center justify-center rounded-full p-1 text-slate-200 transition-colors hover:text-broadcast-gold"
          title={enabled ? 'Stage SFX On (click to mute)' : 'Stage SFX Muted'}
        >
          {enabled && volume > 0 ? (
            <Volume2 className="h-4 w-4 text-broadcast-gold" />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-400" />
          )}
        </button>

        <div className="flex w-0 items-center gap-2 overflow-hidden transition-all duration-300 group-hover:w-28 group-focus-within:w-28">
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={enabled ? volume : 0}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Stage SFX Volume"
            className="h-1.5 w-20 cursor-pointer accent-broadcast-gold"
          />
          <span className="w-7 text-right font-mono text-[11px] tabular-nums text-slate-300">
            {Math.round((enabled ? volume : 0) * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
}
