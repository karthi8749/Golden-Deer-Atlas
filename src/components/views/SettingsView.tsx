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

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackupJson(text);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import JSON backup.', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-base sm:text-lg font-semibold">Settings &amp; Workspace Management</h2>
        <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
          Theme, GitHub sync across Laptop &amp; Mobile, backups, and optional sample showcase.
        </p>
      </div>

      {/* Brand Identity Card */}
      <div
        className="rounded-2xl p-5 border flex flex-col sm:flex-row items-center gap-4"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="w-28 h-28 rounded-2xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: '#0F1D36' }}
        >
          <BrandLogo />
        </div>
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
            onClick={onOpenSync}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <CloudUpload className="w-4 h-4" />
            <span>Open GitHub Sync Controls</span>
          </button>
        </div>
      </div>

      {/* Backup, Demo Data & Reset */}
      <div
        className="rounded-2xl p-5 border space-y-4 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <h3 className="text-sm font-semibold">Backup, Sample Data &amp; Reset</h3>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportBackupJson}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            <Download className="w-4 h-4" />
            <span>Download JSON Backup</span>
          </button>

          <label
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            <Upload className="w-4 h-4" />
            <span>Restore JSON Backup</span>
            <input type="file" accept=".json" className="hidden" onChange={handleImport} />
          </label>

          <button
            type="button"
            onClick={loadDemoShowcase}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-gold)', color: 'var(--gd-gold-strong)' }}
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Cocopeat Demo</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer text-red-500"
            style={{ borderColor: 'rgba(185,28,28,0.35)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset / Start Fresh</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Reset Golden Deer Atlas Workspace?"
        message="This clears all local notes, categories, links, images, suppliers, and financial sheets on this device, restoring a fresh Cocopeat workspace."
        confirmLabel="Reset Workspace"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          await resetWorkspace();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
