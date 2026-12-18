import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  {
    key: 'Space',
    action: 'Arm / Reset Buzzers',
    detail:
      'Arms buzzers when locked. Resets queue & unlocks all teams if already armed or buzzed.',
  },
  {
    key: 'Enter',
    action: 'Reveal Answer',
    detail:
      'Reveals the correct option on Stage Display & locks buzzers for the active question.',
  },
  {
    key: 'P',
    action: 'Pause / Resume Timer',
    detail: 'Toggles the active countdown timer between running and paused.',
  },
  {
    key: 'C',
    action: 'Mark Correct',
    detail:
      'Awards question points + chime to the active buzzing team (or Hot Seat team).',
  },
  {
    key: 'W',
    action: 'Mark Wrong',
    detail:
      'Applies wrong penalty + buzzer sound (and locks out in Buzzer Round) for target team.',
  },
];

export function KeyboardShortcutsModal({
  open,
  onClose,
}: KeyboardShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-broadcast-border bg-broadcast-navy shadow-broadcast-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-broadcast-border bg-broadcast-surface/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-broadcast-gold-light" />
            <div>
              <h2 className="text-base font-bold text-white">
                Live Stage Keyboard Shortcuts
              </h2>
              <p className="text-xs text-slate-400">
                Active on the Live Control tab when not typing in a text field
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-broadcast-border bg-broadcast-panel hover:bg-broadcast-border/60 text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.key}
              className="flex items-start gap-4 rounded-xl border border-broadcast-border/70 bg-broadcast-surface/60 px-4 py-3"
            >
              <kbd className="shrink-0 min-w-[68px] text-center px-2.5 py-1 rounded-lg bg-broadcast-obsidian border border-broadcast-gold/40 font-mono text-xs font-bold text-broadcast-gold-light shadow-sm">
                {item.key}
              </kbd>
              <div>
                <div className="text-sm font-semibold text-white">
                  {item.action}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
