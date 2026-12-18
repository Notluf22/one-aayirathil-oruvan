import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { AdminGameState, ShowSettings } from '@shared/types';

interface SettingsBackupTabProps {
  state: AdminGameState;
  adminToken: string;
  onUpdateSettings: (partial: Partial<ShowSettings>) => Promise<boolean>;
  onLoadSampleData: () => void;
  onResetShow: (options: {
    resetScores: boolean;
    resetLifelines: boolean;
    clearDevices: boolean;
  }) => void;
  onNotify: (kind: 'success' | 'error', msg: string) => void;
}

export function SettingsBackupTab({
  state,
  adminToken,
  onUpdateSettings,
  onLoadSampleData,
  onResetShow,
  onNotify,
}: SettingsBackupTabProps) {
  const [form, setForm] = useState<ShowSettings>(state.settings);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const [confirmSample, setConfirmSample] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetScores, setResetScores] = useState(true);
  const [resetLifelines, setResetLifelines] = useState(true);
  const [clearDevices, setClearDevices] = useState(false);

  useEffect(() => {
    setForm(state.settings);
  }, [state.settings]);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    const cleanPin = form.roomPin.replace(/\D/g, '').slice(0, 4);
    if (cleanPin.length !== 4) {
      onNotify('error', 'Room PIN must be exactly 4 digits.');
      return;
    }
    if (!form.adminPassword.trim()) {
      onNotify('error', 'Admin password cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateSettings({
        ...form,
        roomPin: cleanPin,
        showTitle: form.showTitle.trim() || 'ONE | Aayirathil Oruvan',
        autoAnswerTimerSec: Math.max(3, Math.round(form.autoAnswerTimerSec || 10)),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleExportJson() {
    setExporting(true);
    try {
      const res = await fetch('/api/state/export', {
        headers: { 'x-admin-token': adminToken },
      });
      if (!res.ok) {
        onNotify('error', 'Export failed: unauthorized or server error');
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `one-show-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('success', 'Show state JSON exported successfully');
    } catch {
      onNotify('error', 'Failed to download show backup JSON');
    } finally {
      setExporting(false);
    }
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = await fetch('/api/state/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
        },
        body: JSON.stringify(parsed),
      });
      const result = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !result.ok) {
        onNotify('error', result.error || 'Import failed: invalid JSON format');
        return;
      }
      onNotify('success', `Imported show backup from ${file.name}`);
    } catch (err: unknown) {
      onNotify(
        'error',
        err instanceof Error ? `Import error: ${err.message}` : 'Invalid JSON file'
      );
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  }

  return (
    <div className="p-3 lg:p-5 max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Show Settings (7 cols) */}
      <form
        onSubmit={handleSaveSettings}
        className="lg:col-span-7 rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-5 space-y-4 shadow-broadcast-card"
      >
        <div className="flex items-center gap-2 border-b border-broadcast-border pb-3">
          <Shield className="w-5 h-5 text-broadcast-gold-light" />
          <div>
            <h2 className="text-base font-extrabold text-white">
              Show Settings & Security
            </h2>
            <p className="text-xs text-slate-400">
              Configure PIN, password, scoring defaults & auto-answer timer
            </p>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Show Title
          </span>
          <input
            type="text"
            value={form.showTitle}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, showTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border text-sm text-white font-malayalam"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Room PIN (4 Digits)
            </span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={form.roomPin}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  roomPin: e.target.value.replace(/\D/g, '').slice(0, 4),
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-base font-bold tracking-[0.25em] text-broadcast-gold-light"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Admin Password
            </span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.adminPassword}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, adminPassword: e.target.value }))
                }
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-sm text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Default Points Correct
            </span>
            <input
              type="number"
              value={form.defaultPointsCorrect}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  defaultPointsCorrect: Number(e.target.value),
                }))
              }
              className="w-full px-3.5 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-sm text-emerald-300"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Default Points Wrong
            </span>
            <input
              type="number"
              value={form.defaultPointsWrong}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  defaultPointsWrong: Number(e.target.value),
                }))
              }
              className="w-full px-3.5 py-2 rounded-xl bg-broadcast-obsidian border border-broadcast-border font-mono text-sm text-rose-300"
            />
          </label>
        </div>

        {/* Auto-Answer Timer Settings */}
        <div className="rounded-xl border border-broadcast-border bg-broadcast-obsidian/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-white">
                Auto-Answer Timer on Buzz
              </div>
              <div className="text-[11px] text-slate-400">
                Automatically starts a countdown when a team buzzes in
              </div>
            </div>
            <input
              type="checkbox"
              checked={form.autoAnswerTimerEnabled}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  autoAnswerTimerEnabled: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-broadcast-gold cursor-pointer"
            />
          </div>

          <label className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-300">
              Answer Countdown Duration (seconds)
            </span>
            <input
              type="number"
              min={3}
              max={60}
              disabled={!form.autoAnswerTimerEnabled}
              value={form.autoAnswerTimerSec}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  autoAnswerTimerSec: Number(e.target.value),
                }))
              }
              className="w-24 px-3 py-1.5 rounded-lg bg-broadcast-surface border border-broadcast-border font-mono text-xs text-white disabled:opacity-40"
            />
          </label>
        </div>

        {/* Mirror Question on /play */}
        <label className="rounded-xl border border-broadcast-border bg-broadcast-obsidian/70 p-3.5 flex items-center justify-between gap-2 cursor-pointer">
          <div>
            <div className="text-xs font-bold text-white">
              Mirror Active Question on Contestant Phones (/play)
            </div>
            <div className="text-[11px] text-slate-400">
              Shows spoiler-free question text & options on mobile buzzers
            </div>
          </div>
          <input
            type="checkbox"
            checked={form.showQuestionOnPlay}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                showQuestionOnPlay: e.target.checked,
              }))
            }
            className="w-4 h-4 accent-broadcast-electric cursor-pointer"
          />
        </label>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light text-broadcast-obsidian font-extrabold text-xs inline-flex items-center gap-2 hover:brightness-110 transition disabled:opacity-50 shadow-gold-glow"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Right: Offline JSON Backup & Danger Zone (5 cols) */}
      <div className="lg:col-span-5 space-y-4">
        {/* Offline JSON Backup */}
        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/95 p-5 space-y-3.5 shadow-broadcast-card">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-broadcast-electric-light" />
            <div>
              <h2 className="text-base font-extrabold text-white">
                Offline Backup & Recovery
              </h2>
              <p className="text-xs text-slate-400">
                Export or restore full show state JSON for instant laptop failover
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              disabled={exporting}
              className="py-2.5 px-3 rounded-xl bg-broadcast-electric/20 hover:bg-broadcast-electric/35 border border-broadcast-electric/50 text-broadcast-electric-light text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Export JSON'}
            </button>

            <label className="py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Importing...' : 'Import JSON'}</span>
              <input
                type="file"
                accept=".json,application/json"
                disabled={importing}
                onChange={(e) => void handleImportJson(e)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Sample Data & Reset Show */}
        <div className="rounded-2xl border border-rose-500/35 bg-broadcast-navy/95 p-5 space-y-4 shadow-broadcast-card">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-extrabold text-white">
                Rehearsal & Show Reset Tools
              </h2>
              <p className="text-xs text-slate-400">
                Protected by confirmation to prevent accidental stage wipes
              </p>
            </div>
          </div>

          {/* Load Sample Data */}
          <div className="rounded-xl border border-broadcast-border bg-broadcast-obsidian/70 p-3.5 space-y-2.5">
            <div>
              <div className="text-xs font-bold text-white">
                Load Sample Question Bank
              </div>
              <div className="text-[11px] text-slate-400">
                Replaces current questions with the official 73-question
                Aayirathil Oruvan pack (7 Round 1, 12 Lifeline, 6 Buzzer, 48
                Tie-Breaker &amp; Reserve).
              </div>
            </div>
            {!confirmSample ? (
              <button
                type="button"
                onClick={() => setConfirmSample(true)}
                className="px-3 py-2 rounded-xl border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Sample Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onLoadSampleData();
                    setConfirmSample(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-broadcast-obsidian text-xs font-extrabold"
                >
                  Yes, Replace Questions
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSample(false)}
                  className="px-3 py-1.5 rounded-lg bg-broadcast-panel text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Reset Scores & Lifelines */}
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 space-y-2.5">
            <div>
              <div className="text-xs font-bold text-rose-200">
                Reset Scores & Lifelines
              </div>
              <div className="text-[11px] text-rose-200/75">
                Resets live round state to Standby and clears selected items.
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-200">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetScores}
                  onChange={(e) => setResetScores(e.target.checked)}
                  className="accent-rose-500"
                />
                <span>Reset all 6 team scores to 0</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetLifelines}
                  onChange={(e) => setResetLifelines(e.target.checked)}
                  className="accent-rose-500"
                />
                <span>Restore Audience Poll & Meet a Friend to Available</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={clearDevices}
                  onChange={(e) => setClearDevices(e.target.checked)}
                  className="accent-rose-500"
                />
                <span>Disconnect & kick all contestant phones</span>
              </label>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Show State
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetShow({
                      resetScores,
                      resetLifelines,
                      clearDevices,
                    });
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg bg-broadcast-panel text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
