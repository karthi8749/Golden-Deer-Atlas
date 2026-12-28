import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  HelpCircle,
  KeyRound,
  LogOut,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatDateTime } from '../../utils/format';
import { ConfirmModal } from '../common/ConfirmModal';
import { GoldenDeerLoader } from '../common/GoldenDeerLoader';

export const GitHubSyncModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const {
    githubConfig,
    saveGitHubConfig,
    disconnectGitHub,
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
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  // Reset transient modal & form state cleanly whenever open toggles
  useEffect(() => {
    if (open) {
      setForm(githubConfig);
      setEditingConfig(!githubConfig.owner || !githubConfig.repo || !githubConfig.token);
      setShowGuide(false);
      setTestResult(null);
      setErrorMsg(null);
      setConfirmReplace(false);
      setConfirmDisconnect(false);
      setTesting(false);
    } else {
      setTestResult(null);
      setErrorMsg(null);
      setConfirmReplace(false);
      setConfirmDisconnect(false);
      setTesting(false);
    }
    // Intentionally sync form snapshot on open transition without resetting user typing if githubConfig updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close on Escape (dismissing nested confirmation modals first)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmReplace) {
        setConfirmReplace(false);
        return;
      }
      if (confirmDisconnect) {
        setConfirmDisconnect(false);
        return;
      }
      if (!syncing && !testing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDisconnect, confirmReplace, onClose, open, syncing, testing]);

  if (!open) return null;

  const isConfigured = Boolean(githubConfig.owner && githubConfig.repo && githubConfig.token);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testing || syncing) return;
    setErrorMsg(null);
    setTestResult(null);

    const nextOwner = form.owner.trim();
    const nextRepo = form.repo.trim();
    const nextBranch = form.branch.trim() || 'main';
    const nextToken = form.token.trim();
    const nextDevice = form.deviceName.trim() || 'My Device';

    if (!nextOwner || !nextRepo || !nextToken) {
      setErrorMsg('Please enter GitHub Username, Repository Name, and Personal Access Token.');
      return;
    }

    const repoTargetChanged =
      nextOwner !== githubConfig.owner.trim() ||
      nextRepo !== githubConfig.repo.trim() ||
      nextBranch !== (githubConfig.branch.trim() || 'main');

    setTesting(true);
    try {
      const clean = {
        ...form,
        owner: nextOwner,
        repo: nextRepo,
        branch: nextBranch,
        token: nextToken,
        deviceName: nextDevice,
        lastSyncedCommitSha: repoTargetChanged ? undefined : form.lastSyncedCommitSha,
        lastSyncedAt: repoTargetChanged ? undefined : form.lastSyncedAt,
      };
      const status = await testGitHub(clean);
      saveGitHubConfig(clean);
      setForm(clean);
      setTestResult(status);
      setEditingConfig(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed. Check repo and token.');
    } finally {
      setTesting(false);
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

  const handleDisconnect = () => {
    disconnectGitHub();
    setConfirmDisconnect(false);
    setTestResult(null);
    setErrorMsg(null);
    setForm({
      owner: '',
      repo: '',
      branch: 'main',
      token: '',
      deviceName: githubConfig.deviceName || 'My Device',
    });
    setEditingConfig(true);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gh-sync-modal-title"
          className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          {/* Header */}
          <div
            className="px-5 py-4 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 id="gh-sync-modal-title" className="text-sm sm:text-base font-semibold truncate">
                  Laptop ↔ Mobile GitHub Sync
                </h3>
                <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                  Upload research from laptop, refresh on mobile &amp; vice versa
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={syncing || testing}
              onClick={onClose}
              aria-label="Close GitHub Sync modal"
              className="w-10 h-10 -mr-1.5 flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer disabled:opacity-40 shrink-0"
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
              <div
                role="alert"
                className="rounded-xl p-3 text-xs border border-red-500/40 bg-red-500/10"
                style={{ color: 'var(--gd-danger)' }}
              >
                {errorMsg}
              </div>
            )}
            {testResult && (
              <div
                className="rounded-xl p-3 text-xs border border-emerald-500/40 bg-emerald-500/10 flex items-center gap-2"
                style={{ color: 'var(--gd-success)' }}
              >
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
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--gd-muted)' }}>Repository:</span>
                    <span className="font-semibold truncate">
                      {githubConfig.owner}/{githubConfig.repo} ({githubConfig.branch})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--gd-muted)' }}>This Device:</span>
                    <span className="font-medium truncate">{githubConfig.deviceName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--gd-muted)' }}>Last Synced:</span>
                    <span>{formatDateTime(githubConfig.lastSyncedAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--gd-muted)' }}>Local Status:</span>
                    <span
                      className="font-semibold text-right"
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
                    onClick={() => setConfirmReplace(true)}
                    className="underline cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--gd-muted)' }}
                  >
                    Replace local copy cleanly from GitHub
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => setConfirmDisconnect(true)}
                      className="inline-flex items-center gap-1 font-medium cursor-pointer disabled:opacity-50"
                      style={{ color: 'var(--gd-danger)' }}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Disconnect / Clear Token</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => {
                        setForm(githubConfig);
                        setErrorMsg(null);
                        setTestResult(null);
                        setEditingConfig(true);
                      }}
                      className="font-medium cursor-pointer disabled:opacity-50"
                      style={{ color: 'var(--gd-gold-strong)' }}
                    >
                      Change Repo / Token
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Setup Form */}
            {(!isConfigured || editingConfig) && (
              <form onSubmit={handleSaveConfig} className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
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
                      disabled={testing}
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
                      disabled={testing}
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
                      disabled={testing}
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
                      disabled={testing}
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
                    disabled={testing}
                    autoComplete="current-password"
                    placeholder="github_pat_..."
                    value={form.token}
                    onChange={(e) => setForm({ ...form, token: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent font-mono"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div>
                    {isConfigured && (
                      <button
                        type="button"
                        disabled={testing || syncing}
                        onClick={() => setConfirmDisconnect(true)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border cursor-pointer disabled:opacity-50"
                        style={{ borderColor: 'rgba(185,28,28,0.35)', color: 'var(--gd-danger)' }}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Clear Token</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isConfigured && (
                      <button
                        type="button"
                        disabled={testing}
                        onClick={() => {
                          setErrorMsg(null);
                          setEditingConfig(false);
                        }}
                        className="px-4 py-2 rounded-xl border cursor-pointer disabled:opacity-50"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={testing || syncing}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-60"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      {testing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>{testing ? 'Testing Connection...' : 'Test & Save Connection'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmReplace}
        title="Replace Local Workspace From GitHub?"
        message="This overwrites all local products, notes, canvas boards, media files, and unpushed changes on this device with the latest snapshot stored in GitHub."
        confirmLabel="Replace Local Copy"
        onCancel={() => setConfirmReplace(false)}
        onConfirm={async () => {
          setConfirmReplace(false);
          await handlePull('replace');
        }}
      />

      <ConfirmModal
        open={confirmDisconnect}
        title="Disconnect GitHub & Clear Token?"
        message="This removes your GitHub repository configuration and Personal Access Token from this browser. Your local workspace data stays untouched."
        confirmLabel="Disconnect & Clear Token"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={handleDisconnect}
      />
    </>
  );
};
