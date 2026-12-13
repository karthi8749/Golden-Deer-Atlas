import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  HelpCircle,
  KeyRound,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatDateTime } from '../../utils/format';
import { GoldenDeerLoader } from '../common/GoldenDeerLoader';

export const GitHubSyncModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const {
    githubConfig,
    saveGitHubConfig,
    hasUnsyncedChanges,
    syncing,
    testGitHub,
    uploadToGitHub,
    refreshFromGitHub,
  } = useWorkspace();

  const [form, setForm] = useState(githubConfig);
  const [editingConfig, setEditingConfig] = useState(
    !githubConfig.owner || !githubConfig.repo || !githubConfig.token,
  );
  const [showGuide, setShowGuide] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const isConfigured = Boolean(githubConfig.owner && githubConfig.repo && githubConfig.token);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setTestResult(null);
    if (!form.owner.trim() || !form.repo.trim() || !form.token.trim()) {
      setErrorMsg('Please enter GitHub Username, Repository Name, and Personal Access Token.');
      return;
    }
    try {
      const clean = {
        ...form,
        owner: form.owner.trim(),
        repo: form.repo.trim(),
        branch: form.branch.trim() || 'main',
        token: form.token.trim(),
        deviceName: form.deviceName.trim() || 'My Device',
      };
      const status = await testGitHub(clean);
      saveGitHubConfig(clean);
      setTestResult(status);
      setEditingConfig(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed. Check repo and token.');
    }
  };

  const handleUpload = async () => {
    setErrorMsg(null);
    try {
      await uploadToGitHub();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handlePull = async (mode: 'merge' | 'replace') => {
    setErrorMsg(null);
    try {
      await refreshFromGitHub(mode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Refresh failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold">Laptop ↔ Mobile GitHub Sync</h3>
              <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Upload research from laptop, refresh on mobile &amp; vice versa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {syncing && (
            <div
              className="rounded-2xl p-3.5 border flex items-center gap-3 text-xs"
              style={{ backgroundColor: 'var(--gd-gold-soft)', borderColor: 'var(--gd-gold)' }}
            >
              <GoldenDeerLoader size={56} compact />
              <div>
                <div className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                  Syncing with GitHub...
                </div>
                <div style={{ color: 'var(--gd-muted)' }}>
                  Merging notes, links, canvas boards, and media files.
                </div>
              </div>
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl p-3 text-xs border border-red-500/40 bg-red-500/10 text-red-500">
              {errorMsg}
            </div>
          )}
          {testResult && (
            <div className="rounded-xl p-3 text-xs border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{testResult}</span>
            </div>
          )}

          {/* Connected Actions */}
          {isConfigured && !editingConfig && (
            <div className="space-y-4">
              <div
                className="rounded-xl p-3.5 border text-xs space-y-1.5"
                style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--gd-muted)' }}>Repository:</span>
                  <span className="font-semibold">
                    {githubConfig.owner}/{githubConfig.repo} ({githubConfig.branch})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--gd-muted)' }}>This Device:</span>
                  <span className="font-medium">{githubConfig.deviceName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--gd-muted)' }}>Last Synced:</span>
                  <span>{formatDateTime(githubConfig.lastSyncedAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--gd-muted)' }}>Local Status:</span>
                  <span
                    className="font-semibold"
                    style={{ color: hasUnsyncedChanges ? 'var(--gd-gold-strong)' : 'var(--gd-success)' }}
                  >
                    {hasUnsyncedChanges ? 'New local changes ready to upload' : 'Up to date'}
                  </span>
                </div>
              </div>

              {/* Primary Two-Way Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleUpload}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold cursor-pointer shadow-sm disabled:opacity-60"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  {syncing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  <span>Upload to GitHub</span>
                </button>

                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => handlePull('merge')}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--gd-navy)',
                    borderColor: 'var(--gd-navy)',
                    color: '#FFFFFF',
                  }}
                >
                  <CloudDownload className="w-4 h-4" />
                  <span>Refresh from GitHub</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => handlePull('replace')}
                  className="underline cursor-pointer"
                  style={{ color: 'var(--gd-muted)' }}
                >
                  Replace local copy cleanly from GitHub
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm(githubConfig);
                    setEditingConfig(true);
                  }}
                  className="font-medium cursor-pointer"
                  style={{ color: 'var(--gd-gold-strong)' }}
                >
                  Change Repo / Token
                </button>
              </div>
            </div>
          )}

          {/* Setup Form */}
          {(!isConfigured || editingConfig) && (
            <form onSubmit={handleSaveConfig} className="space-y-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Connect Your GitHub Sync Repo</span>
                <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  className="flex items-center gap-1 font-medium cursor-pointer"
                  style={{ color: 'var(--gd-gold-strong)' }}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{showGuide ? 'Hide steps' : 'How to setup (1 min)'}</span>
                </button>
              </div>

              {showGuide && (
                <div
                  className="rounded-xl p-3.5 border space-y-1.5 leading-relaxed"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                >
                  <p className="font-semibold">Quick Setup (Do once on Laptop &amp; Mobile):</p>
                  <ol className="list-decimal pl-4 space-y-1" style={{ color: 'var(--gd-muted)' }}>
                    <li>
                      Create a <strong>Private</strong> repo on GitHub (e.g.,{' '}
                      <code>golden-deer-data</code>) so your business notes stay private.
                    </li>
                    <li>
                      Open{' '}
                      <a
                        href="https://github.com/settings/personal-access-tokens/new"
                        target="_blank"
                        rel="noreferrer"
                        className="underline inline-flex items-center gap-0.5"
                        style={{ color: 'var(--gd-gold-strong)' }}
                      >
                        GitHub Fine-grained Tokens <ExternalLink className="w-3 h-3" />
                      </a>
                      , pick that repository, and set <strong>Contents: Read &amp; Write</strong>.
                    </li>
                    <li>Paste Username, Repo Name, and Token here. Your token stays only in this browser.</li>
                  </ol>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>GitHub Username *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. karthikeyan"
                    value={form.owner}
                    onChange={(e) => setForm({ ...form, owner: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Repository Name *</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. golden-deer-data"
                    value={form.repo}
                    onChange={(e) => setForm({ ...form, repo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Branch</span>
                  <input
                    type="text"
                    placeholder="main"
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Device Name</span>
                  <input
                    type="text"
                    placeholder="Laptop / Mobile"
                    value={form.deviceName}
                    onChange={(e) => setForm({ ...form, deviceName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="flex items-center gap-1" style={{ color: 'var(--gd-muted)' }}>
                  <KeyRound className="w-3.5 h-3.5" /> GitHub Personal Access Token *
                </span>
                <input
                  type="password"
                  required
                  placeholder="github_pat_..."
                  value={form.token}
                  onChange={(e) => setForm({ ...form, token: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent font-mono"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                {isConfigured && (
                  <button
                    type="button"
                    onClick={() => setEditingConfig(false)}
                    className="px-4 py-2 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Test &amp; Save Connection
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
