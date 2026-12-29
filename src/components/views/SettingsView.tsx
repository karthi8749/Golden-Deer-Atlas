import React, { useState } from 'react';
import {
  CloudUpload,
  Download,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  AiProvider,
  loadLocalAiConfig,
  saveLocalAiConfig,
} from '../../utils/aiConfig';
import { DEFAULT_STALE_CONFIG, resolveStaleDefaults } from '../../utils/researchIntel';
import { BrandLogo } from '../common/BrandLogo';
import { ConfirmModal } from '../common/ConfirmModal';

export const SettingsView: React.FC<{ onOpenSync: () => void }> = ({ onOpenSync }) => {
  const {
    data,
    toggleTheme,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    loadDemoShowcase,
    resetWorkspace,
    githubConfig,
    notify,
  } = useWorkspace();

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [aiCfg, setAiCfg] = useState(() => loadLocalAiConfig());
  const staleDefaults = resolveStaleDefaults(data.settings.staleDefaults);

  const handleSaveAi = () => {
    saveLocalAiConfig(aiCfg);
    notify(
      aiCfg.provider === 'none'
        ? 'AI extraction disabled (offline extractor remains active).'
        : `Saved ${aiCfg.provider === 'openai' ? 'OpenAI' : 'Gemini'} key on this device only.`,
      'success',
    );
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackupJson(text);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import JSON backup.', 'error');
    } finally {
      input.value = '';
    }
  };

  return (
    <div className="space-y-5 w-full">
      <h2 className="text-base sm:text-lg font-semibold">Settings</h2>

      {/* Brand Identity Card */}
      <div
        className="rounded-2xl p-5 border flex flex-col sm:flex-row items-center gap-4"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <BrandLogo className="sm:mx-0" />
        <div className="space-y-2 flex-1 w-full text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Business Name</span>
              <input
                type="text"
                value={data.settings.businessName}
                onChange={(e) => updateSettings({ businessName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Default Currency</span>
              <input
                type="text"
                value={data.settings.defaultCurrency}
                onChange={(e) => updateSettings({ defaultCurrency: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Personal Vision / Note</span>
            <input
              type="text"
              value={data.settings.ownerNote}
              onChange={(e) => updateSettings({ ownerNote: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>
        </div>
      </div>

      {/* Theme & GitHub Sync */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div
          className="rounded-2xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm font-semibold">Appearance Theme</h3>
          <p style={{ color: 'var(--gd-muted)' }}>
            Switch between Warm White + Dark Navy Light Mode and Deep Navy + Gold Dark Mode.
          </p>
          <button
            type="button"
            data-tour="set-theme"
            onClick={toggleTheme}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border font-semibold cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            {data.settings.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Switch to Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" />
                <span>Switch to Dark Navy Mode</span>
              </>
            )}
          </button>
        </div>

        <div
          className="rounded-2xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm font-semibold">GitHub Cross-Device Sync (Laptop ↔ Mobile)</h3>
          <p style={{ color: 'var(--gd-muted)' }}>
            {githubConfig.owner && githubConfig.repo
              ? `Connected to ${githubConfig.owner}/${githubConfig.repo} (${githubConfig.deviceName})`
              : 'Not connected yet — connect a GitHub repo to upload from Laptop and refresh on Mobile.'}
          </p>
          <button
            type="button"
            data-tour="set-sync"
            onClick={onOpenSync}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <CloudUpload className="w-4 h-4" />
            <span>Open GitHub Sync Controls</span>
          </button>
        </div>
      </div>

      {/* Research Intelligence: Stale Windows & Optional Local-Only AI */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div
          className="rounded-2xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm font-semibold">Outdated Assumption Alerts (Days)</h3>
          <p style={{ color: 'var(--gd-muted)' }}>
            Flag notes, sources, and canvas cards for re-verification once they pass these age limits.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ['quoteDays', 'Supplier Quotes'],
                ['freightDays', 'Freight Rates'],
                ['policyDays', 'Duty / Policy'],
                ['generalDays', 'General Notes'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>{label}</span>
                <input
                  type="number"
                  min={1}
                  value={staleDefaults[key] ?? DEFAULT_STALE_CONFIG[key]}
                  onChange={(e) => {
                    const num = Math.max(1, Number(e.target.value) || DEFAULT_STALE_CONFIG[key]);
                    updateSettings({
                      staleDefaults: { ...staleDefaults, [key]: num },
                    });
                  }}
                  className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            ))}
          </div>
        </div>

        <div
          className="rounded-2xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm font-semibold">Auto-Research Assistant AI (Optional)</h3>
          <p style={{ color: 'var(--gd-muted)' }}>
            Offline heuristic extraction always works free. Add your own key for deeper AI summaries — stored <strong>only on this device</strong> (never synced to GitHub).
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Provider</span>
              <select
                value={aiCfg.provider}
                onChange={(e) => setAiCfg({ ...aiCfg, provider: e.target.value as AiProvider })}
                className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <option value="none">Offline Only (Free)</option>
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Model (optional)</span>
              <input
                type="text"
                value={aiCfg.model}
                placeholder={aiCfg.provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.0-flash'}
                onChange={(e) => setAiCfg({ ...aiCfg, model: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>
          {aiCfg.provider !== 'none' && (
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>API Key (local only)</span>
              <input
                type="password"
                value={aiCfg.apiKey}
                placeholder={aiCfg.provider === 'openai' ? 'sk-...' : 'AIza...'}
                onChange={(e) => setAiCfg({ ...aiCfg, apiKey: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          )}
          <button
            type="button"
            onClick={handleSaveAi}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            Save AI Preference
          </button>
        </div>
      </div>

      {/* Backup, Demo Data & Reset */}
      <div
        className="rounded-2xl p-5 border space-y-4 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <h3 className="text-sm font-semibold">Backup, Sample Data &amp; Reset</h3>
        <div data-tour="set-backup" className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportBackupJson}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            <Download className="w-4 h-4" />
            <span>Download JSON Backup</span>
          </button>

          <label
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer focus-within:ring-2 focus-within:ring-amber-400"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            <Upload className="w-4 h-4" />
            <span>Restore JSON Backup</span>
            <input type="file" accept=".json,application/json" className="sr-only" onChange={handleImport} />
          </label>

          <button
            type="button"
            onClick={() => setConfirmDemo(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-gold)', color: 'var(--gd-gold-strong)' }}
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Cocopeat Demo</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'rgba(185,28,28,0.35)', color: 'var(--gd-danger)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset / Start Fresh</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmDemo}
        title="Load Sample Cocopeat Demo?"
        message="This replaces your current local products, notes, canvas boards, and cached media on this device with the optional Cocopeat sample showcase."
        confirmLabel="Load Sample Demo"
        onCancel={() => setConfirmDemo(false)}
        onConfirm={async () => {
          try {
            await loadDemoShowcase();
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Failed to load sample demo.', 'error');
          } finally {
            setConfirmDemo(false);
          }
        }}
      />

      <ConfirmModal
        open={confirmReset}
        title="Reset Golden Deer Atlas Workspace?"
        message="This clears all local notes, categories, links, images, suppliers, and financial sheets on this device, restoring a fresh Cocopeat workspace."
        confirmLabel="Reset Workspace"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          try {
            await resetWorkspace();
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Failed to reset workspace.', 'error');
          } finally {
            setConfirmReset(false);
          }
        }}
      />
    </div>
  );
};
