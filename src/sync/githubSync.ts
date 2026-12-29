import {
  base64ToBlob,
  blobToBase64,
  normalizeWorkspaceData,
} from '../db/indexedDb';
import {
  EntryRevision,
  GitHubSyncConfig,
  MediaAsset,
  ResearchEntry,
  WorkspaceData,
} from '../types/workspace';

const SYNC_DATA_FILE = 'golden-deer-data/workspace.json';
const SYNC_MEDIA_DIR = 'golden-deer-data/media';
const BLOB_CONCURRENCY = 4;

type GitHubError = Error & { status?: number; retryAfterSeconds?: number };

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x4000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeBranchRef(branch: string): string {
  const clean = (branch || 'main').trim() || 'main';
  return clean.split('/').filter(Boolean).map(encodeURIComponent).join('/');
}

export function getGitHubRepoKey(config: Pick<GitHubSyncConfig, 'owner' | 'repo'>): string {
  return `${config.owner.trim().toLowerCase()}/${config.repo.trim().toLowerCase()}`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < items.length) {
        const current = nextIdx++;
        results[current] = await worker(items[current], current);
      }
    }),
  );
  return results;
}

async function ghRequest<T>(
  config: GitHubSyncConfig,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const owner = encodeURIComponent(config.owner.trim());
  const repo = encodeURIComponent(config.repo.trim());
  const url = `https://api.github.com/repos/${owner}/${repo}${path}`;
  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${config.token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let message = `GitHub API error (${res.status})`;
    try {
      const json = JSON.parse(text);
      if (json.message) message = json.message;
    } catch {
      if (text) message = text.slice(0, 180);
    }

    const retryHeader = res.headers.get('retry-after');
    const resetHeader = res.headers.get('x-ratelimit-reset');
    const remaining = res.headers.get('x-ratelimit-remaining');
    let retryAfterSeconds: number | undefined;
    if (retryHeader && /^\d+$/.test(retryHeader.trim())) {
      retryAfterSeconds = Number(retryHeader.trim());
    } else if (remaining === '0' && resetHeader && /^\d+$/.test(resetHeader.trim())) {
      retryAfterSeconds = Math.max(1, Number(resetHeader.trim()) - Math.floor(Date.now() / 1000));
    }

    if (res.status === 401) {
      message = 'GitHub token is invalid or expired. Please reconnect with a valid token.';
    } else if ((res.status === 403 || res.status === 429) && retryAfterSeconds) {
      message = `${message}. GitHub rate limit reached — retry in ~${retryAfterSeconds}s.`;
    }

    const err = new Error(message) as GitHubError;
    err.status = res.status;
    err.retryAfterSeconds = retryAfterSeconds;
    throw err;
  }

  return (await res.json()) as T;
}

export async function testGitHubConnection(config: GitHubSyncConfig): Promise<{
  fullName: string;
  private: boolean;
  defaultBranch: string;
}> {
  const repo = await ghRequest<{
    full_name: string;
    private: boolean;
    default_branch: string;
    permissions?: { push?: boolean; admin?: boolean; maintain?: boolean; pull?: boolean };
  }>(config, '');

  if (repo.permissions && repo.permissions.push === false) {
    throw new Error(
      `Connected to ${repo.full_name}, but this token lacks write permission. Grant "Contents: Read & Write" to sync.`,
    );
  }

  const branch = config.branch.trim() || repo.default_branch || 'main';
  try {
    await ghRequest<{ object: { sha: string } }>(config, `/git/ref/heads/${encodeBranchRef(branch)}`);
  } catch (err) {
    const status = (err as GitHubError).status;
    if (status === 409) {
      // Truly empty repository — pushToGitHub initializes README on first upload
      return {
        fullName: repo.full_name,
        private: repo.private,
        defaultBranch: repo.default_branch,
      };
    }
    if (status === 404) {
      // Distinguish empty repo (0 commits) vs nonexistent branch on non-empty repo
      let repoHasCommits = false;
      try {
        const commits = await ghRequest<Array<{ sha: string }>>(config, '/commits?per_page=1');
        repoHasCommits = Array.isArray(commits) && commits.length > 0;
      } catch (commitErr) {
        const cStatus = (commitErr as GitHubError).status;
        if (cStatus !== 409) throw commitErr;
      }
      if (repoHasCommits) {
        throw new Error(
          `Branch "${branch}" not found in ${repo.full_name} (default branch: "${repo.default_branch}").`,
        );
      }
    } else {
      throw err;
    }
  }

  return {
    fullName: repo.full_name,
    private: repo.private,
    defaultBranch: repo.default_branch,
  };
}

function mergeRevisions(
  localRevs: EntryRevision[],
  remoteRevs: EntryRevision[],
  mergedDeleted: Record<string, string>,
): EntryRevision[] {
  const map = new Map<string, EntryRevision>();
  for (const rev of [...(localRevs || []), ...(remoteRevs || [])]) {
    if (!rev || !rev.id) continue;
    const delTime = mergedDeleted[rev.id];
    if (delTime && delTime >= (rev.savedAt || '')) continue;
    const existing = map.get(rev.id);
    if (!existing || (rev.savedAt || '') > (existing.savedAt || '')) {
      map.set(rev.id, rev);
    }
  }
  return Array.from(map.values()).sort((a, b) => (a.savedAt || '').localeCompare(b.savedAt || ''));
}

/**
 * Timestamp-aware smart merge between two WorkspaceData snapshots.
 * Honors tombstones (`deletedIds`), merges entry revisions by id, prunes orphaned children,
 * and protects device-local UI preferences from unexpected remote overwrites.
 */
export function mergeWorkspaceData(localInput: WorkspaceData, remoteInput: WorkspaceData): WorkspaceData {
  const local = normalizeWorkspaceData(localInput);
  const remote = normalizeWorkspaceData(remoteInput);

  const mergedDeleted: Record<string, string> = { ...(local.deletedIds || {}) };
  for (const [id, ts] of Object.entries(remote.deletedIds || {})) {
    if (!mergedDeleted[id] || ts > mergedDeleted[id]) {
      mergedDeleted[id] = ts;
    }
  }

  function mergeList<T extends { id: string; updatedAt?: string; timestamp?: string }>(
    localArr: T[],
    remoteArr: T[],
  ): T[] {
    const map = new Map<string, T>();
    const all = [...(localArr || []), ...(remoteArr || [])];
    for (const item of all) {
      if (!item || !item.id) continue;
      const itemTime = item.updatedAt || item.timestamp || '';
      const delTime = mergedDeleted[item.id];
      if (delTime && delTime >= itemTime) {
        continue;
      }
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
      } else {
        const existingTime = existing.updatedAt || existing.timestamp || '';
        if (itemTime > existingTime) {
          map.set(item.id, item);
        }
      }
    }
    return Array.from(map.values());
  }

  function mergeEntries(localArr: ResearchEntry[], remoteArr: ResearchEntry[]): ResearchEntry[] {
    const map = new Map<string, ResearchEntry>();
    for (const item of [...(localArr || []), ...(remoteArr || [])]) {
      if (!item || !item.id) continue;
      const itemTime = item.updatedAt || '';
      const delTime = mergedDeleted[item.id];
      if (delTime && delTime >= itemTime) {
        continue;
      }
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, {
          ...item,
          revisions: mergeRevisions(item.revisions || [], [], mergedDeleted),
        });
      } else {
        const existingTime = existing.updatedAt || '';
        const winner = itemTime > existingTime ? item : existing;
        const earliestCreated =
          existing.createdAt && item.createdAt
            ? existing.createdAt < item.createdAt
              ? existing.createdAt
              : item.createdAt
            : winner.createdAt;
        map.set(item.id, {
          ...winner,
          createdAt: earliestCreated,
          revisions: mergeRevisions(existing.revisions || [], item.revisions || [], mergedDeleted),
        });
      }
    }
    return Array.from(map.values());
  }

  const rawProducts = mergeList(local.products, remote.products);
  const validProductIds = new Set(rawProducts.map((p) => p.id));

  const stages = mergeList(local.stages, remote.stages).filter(
    (s) => s.productId && validProductIds.has(s.productId),
  );

  const categories = mergeList(local.categories, remote.categories).filter(
    (c) => c.productId && validProductIds.has(c.productId),
  );
  const validCategoryIds = new Set(categories.map((c) => c.id));
  const categoryProductMap = new Map(categories.map((c) => [c.id, c.productId]));

  const isCategoryValidForProduct = (catId?: string, prodId?: string) =>
    Boolean(catId && validCategoryIds.has(catId) && (!prodId || categoryProductMap.get(catId) === prodId));

  const resources = mergeList(local.resources, remote.resources)
    .filter((r) => !r.productId || validProductIds.has(r.productId))
    .map((r) =>
      r.categoryId && !isCategoryValidForProduct(r.categoryId, r.productId)
        ? { ...r, categoryId: undefined }
        : r,
    );
  const validResourceIds = new Set(resources.map((r) => r.id));

  const assets = mergeList(local.assets, remote.assets)
    .filter((a) => !a.productId || validProductIds.has(a.productId))
    .map((a) =>
      a.categoryId && !isCategoryValidForProduct(a.categoryId, a.productId)
        ? { ...a, categoryId: undefined }
        : a,
    );
  const validAssetIds = new Set(assets.map((a) => a.id));

  const products = rawProducts.map((p) =>
    p.coverAssetId && !validAssetIds.has(p.coverAssetId) ? { ...p, coverAssetId: undefined } : p,
  );

  const contacts = mergeList(local.contacts, remote.contacts)
    .filter((c) => !c.productId || validProductIds.has(c.productId))
    .map((c) => ({
      ...c,
      linkedAssetIds: (c.linkedAssetIds || []).filter((id) => validAssetIds.has(id)),
      linkedResourceIds: (c.linkedResourceIds || []).filter((id) => validResourceIds.has(id)),
    }));
  const validContactIds = new Set(contacts.map((c) => c.id));

  const entries = mergeEntries(local.entries, remote.entries)
    .filter((e) => !e.productId || validProductIds.has(e.productId))
    .map((e) => ({
      ...e,
      categoryId: isCategoryValidForProduct(e.categoryId, e.productId) ? e.categoryId : undefined,
      linkedAssetIds: (e.linkedAssetIds || []).filter((id) => validAssetIds.has(id)),
      linkedResourceIds: (e.linkedResourceIds || []).filter((id) => validResourceIds.has(id)),
    }));
  const validEntryIds = new Set(entries.map((e) => e.id));

  const canvasNodes = mergeList(local.canvasNodes, remote.canvasNodes)
    .filter(
      (n) =>
        n.productId &&
        validProductIds.has(n.productId) &&
        (!n.categoryId || isCategoryValidForProduct(n.categoryId, n.productId)),
    )
    .map((n) => ({
      ...n,
      linkedEntryId: n.linkedEntryId && validEntryIds.has(n.linkedEntryId) ? n.linkedEntryId : undefined,
      linkedResourceId:
        n.linkedResourceId && validResourceIds.has(n.linkedResourceId) ? n.linkedResourceId : undefined,
      linkedAssetId: n.linkedAssetId && validAssetIds.has(n.linkedAssetId) ? n.linkedAssetId : undefined,
      linkedContactId: n.linkedContactId && validContactIds.has(n.linkedContactId) ? n.linkedContactId : undefined,
    }));
  const validNodeIds = new Set(canvasNodes.map((n) => n.id));

  const canvasEdges = mergeList(local.canvasEdges, remote.canvasEdges).filter(
    (e) =>
      e.productId &&
      validProductIds.has(e.productId) &&
      validNodeIds.has(e.fromNodeId) &&
      validNodeIds.has(e.toNodeId) &&
      (!e.categoryId || isCategoryValidForProduct(e.categoryId, e.productId)),
  );

  const canvasStrokes = mergeList(local.canvasStrokes || [], remote.canvasStrokes || []).filter(
    (s) =>
      s.productId &&
      validProductIds.has(s.productId) &&
      (!s.categoryId || isCategoryValidForProduct(s.categoryId, s.productId)),
  );

  const canvasArrows = mergeList(local.canvasArrows || [], remote.canvasArrows || []).filter(
    (a) =>
      a.productId &&
      validProductIds.has(a.productId) &&
      (!a.categoryId || isCategoryValidForProduct(a.categoryId, a.productId)),
  );

  const exportKnowledge = mergeList(local.exportKnowledge, remote.exportKnowledge).map((k) => ({
    ...k,
    productIds: (k.productIds || []).filter((id) => validProductIds.has(id)),
    linkedAssetIds: (k.linkedAssetIds || []).filter((id) => validAssetIds.has(id)),
    linkedResourceIds: (k.linkedResourceIds || []).filter((id) => validResourceIds.has(id)),
  }));

  const financialScenarios = mergeList(local.financialScenarios, remote.financialScenarios).filter(
    (f) => !f.productId || validProductIds.has(f.productId),
  );

  const tasks = mergeList(local.tasks, remote.tasks)
    .filter((t) => !t.productId || validProductIds.has(t.productId))
    .map((t) => ({
      ...t,
      categoryId: isCategoryValidForProduct(t.categoryId, t.productId) ? t.categoryId : undefined,
    }));

  const timeline = mergeList(local.timeline, remote.timeline)
    .filter((t) => (!t.productId || validProductIds.has(t.productId)) && !mergedDeleted[t.entityId])
    .map((t) => ({
      ...t,
      categoryId: isCategoryValidForProduct(t.categoryId, t.productId) ? t.categoryId : undefined,
    }))
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 400);

  const rawResume =
    (remote.resumeState?.lastVisitedAt || '') > (local.resumeState?.lastVisitedAt || '')
      ? remote.resumeState
      : local.resumeState;

  const validResumeProductId =
    rawResume?.lastProductId && validProductIds.has(rawResume.lastProductId)
      ? rawResume.lastProductId
      : undefined;
  const validResumeCategoryId =
    validResumeProductId &&
    rawResume?.lastCategoryId &&
    isCategoryValidForProduct(rawResume.lastCategoryId, validResumeProductId)
      ? rawResume.lastCategoryId
      : undefined;
  const validResumeEntryId =
    validResumeProductId && rawResume?.lastEntryId && validEntryIds.has(rawResume.lastEntryId)
      ? rawResume.lastEntryId
      : undefined;

  const remoteNewer = (remote.updatedAt || '') > (local.updatedAt || '');
  const settings: WorkspaceData['settings'] = {
    ...(remoteNewer
      ? {
          ...local.settings,
          businessName: remote.settings.businessName || local.settings.businessName,
          ownerNote: remote.settings.ownerNote ?? local.settings.ownerNote,
          defaultCurrency: remote.settings.defaultCurrency || local.settings.defaultCurrency,
          ...(remote.settings.staleDefaults ? { staleDefaults: remote.settings.staleDefaults } : {}),
        }
      : local.settings),
    // Keep device-local UI preferences intact
    theme: local.settings.theme,
    sidebarCollapsed: local.settings.sidebarCollapsed,
    demoBannerDismissed: local.settings.demoBannerDismissed,
  };

  const mergedDismissedConflicts = Array.from(
    new Set([...(local.dismissedConflictKeys || []), ...(remote.dismissedConflictKeys || [])]),
  );

  return {
    schemaVersion: Math.max(local.schemaVersion || 1, remote.schemaVersion || 1),
    updatedAt: new Date().toISOString(),
    deletedIds: mergedDeleted,
    dismissedConflictKeys: mergedDismissedConflicts,
    products,
    stages,
    categories,
    entries,
    canvasNodes,
    canvasEdges,
    canvasStrokes,
    canvasArrows,
    resources,
    assets,
    contacts,
    exportKnowledge,
    financialScenarios,
    tasks,
    timeline,
    resumeState: {
      lastProductId: validResumeProductId,
      lastTab: rawResume?.lastTab,
      lastCategoryId: validResumeCategoryId,
      lastEntryId: validResumeEntryId,
      lastVisitedAt: rawResume?.lastVisitedAt,
    },
    settings,
  };
}

interface TreeBlobEntry {
  sha: string;
  size?: number;
}

async function fetchRepoBlobTreeMap(
  config: GitHubSyncConfig,
  treeSha: string,
): Promise<Map<string, TreeBlobEntry>> {
  const treeRes = await ghRequest<{
    sha: string;
    truncated?: boolean;
    tree: Array<{ path: string; type: 'blob' | 'tree' | 'commit'; sha: string; size?: number }>;
  }>(config, `/git/trees/${treeSha}?recursive=1`);

  const map = new Map<string, TreeBlobEntry>();
  for (const item of treeRes.tree || []) {
    if (item.type === 'blob') {
      map.set(item.path, { sha: item.sha, size: item.size });
    }
  }

  // Fallback if root repo is huge & truncated and golden-deer-data wasn't included
  if (treeRes.truncated && !map.has(SYNC_DATA_FILE)) {
    const rootTree = await ghRequest<{
      tree: Array<{ path: string; type: string; sha: string }>;
    }>(config, `/git/trees/${treeSha}`);
    const dataDir = (rootTree.tree || []).find((t) => t.path === 'golden-deer-data' && t.type === 'tree');
    if (dataDir) {
      const subTree = await ghRequest<{
        tree: Array<{ path: string; type: string; sha: string; size?: number }>;
      }>(config, `/git/trees/${dataDir.sha}?recursive=1`);
      for (const item of subTree.tree || []) {
        if (item.type === 'blob') {
          map.set(`golden-deer-data/${item.path}`, { sha: item.sha, size: item.size });
        }
      }
    }
  }

  return map;
}

async function fetchGitBlobBase64(config: GitHubSyncConfig, blobSha: string): Promise<string> {
  const blob = await ghRequest<{ content: string; encoding?: string }>(config, `/git/blobs/${blobSha}`);
  if (blob.encoding === 'utf-8') {
    return utf8ToBase64(blob.content || '');
  }
  return blob.content || '';
}

function resolveAssetTreePath(
  asset: MediaAsset,
  treeMap: Map<string, TreeBlobEntry>,
): { path: string; entry: TreeBlobEntry } | null {
  if (asset.githubPath) {
    const direct = treeMap.get(asset.githubPath);
    if (direct) return { path: asset.githubPath, entry: direct };
  }
  const legacyPath = `${SYNC_MEDIA_DIR}/${asset.id}`;
  const legacy = treeMap.get(legacyPath);
  if (legacy) return { path: legacyPath, entry: legacy };

  const prefix = `${SYNC_MEDIA_DIR}/${asset.id}_`;
  for (const [path, entry] of treeMap.entries()) {
    if (path.startsWith(prefix)) {
      return { path, entry };
    }
  }
  return null;
}

export interface MediaDownloadFailure {
  assetId: string;
  title: string;
  error: string;
}

export interface PullResult {
  found: boolean;
  commitSha?: string;
  remoteData?: WorkspaceData;
  downloadedMedia: Array<{ assetId: string; blob: Blob }>;
  failedMedia: MediaDownloadFailure[];
  treePaths?: Map<string, TreeBlobEntry>;
}

export async function pullFromGitHub(
  config: GitHubSyncConfig,
  existingLocalAssets: Set<string>,
): Promise<PullResult> {
  const branch = config.branch.trim() || 'main';
  const repoKey = getGitHubRepoKey(config);
  let commitSha: string | undefined;

  try {
    const ref = await ghRequest<{ object: { sha: string } }>(
      config,
      `/git/ref/heads/${encodeBranchRef(branch)}`,
    );
    commitSha = ref.object.sha;
  } catch (err) {
    const status = (err as GitHubError).status;
    if (status === 404 || status === 409) {
      return { found: false, downloadedMedia: [], failedMedia: [] };
    }
    throw err;
  }

  const commit = await ghRequest<{ tree: { sha: string } }>(config, `/git/commits/${commitSha}`);
  const treeMap = await fetchRepoBlobTreeMap(config, commit.tree.sha);
  const wsEntry = treeMap.get(SYNC_DATA_FILE);

  if (!wsEntry) {
    return { found: false, commitSha, downloadedMedia: [], failedMedia: [], treePaths: treeMap };
  }

  const wsBlob = await ghRequest<{ content: string; encoding?: string }>(
    config,
    `/git/blobs/${wsEntry.sha}`,
  );
  const rawJson =
    wsBlob.encoding === 'utf-8' ? wsBlob.content || '' : base64ToUtf8(wsBlob.content || '');
  const parsed = JSON.parse(rawJson) as WorkspaceData;
  const remoteData = normalizeWorkspaceData(parsed);

  // Stamp repoKey on assets present in this repo's tree so cross-repo switching stays accurate
  remoteData.assets = remoteData.assets.map((asset) => {
    const resolved = resolveAssetTreePath(asset, treeMap);
    if (resolved) {
      return {
        ...asset,
        githubPath: resolved.path,
        githubRepoKey: repoKey,
      };
    }
    return asset;
  });

  const missingAssets = remoteData.assets.filter((a) => !existingLocalAssets.has(a.id));
  const downloadedMedia: Array<{ assetId: string; blob: Blob }> = [];
  const failedMedia: MediaDownloadFailure[] = [];

  await mapWithConcurrency(missingAssets, BLOB_CONCURRENCY, async (asset) => {
    const resolved = resolveAssetTreePath(asset, treeMap);
    if (!resolved) {
      failedMedia.push({
        assetId: asset.id,
        title: asset.title || asset.filename,
        error: 'File missing from remote Git tree',
      });
      return;
    }

    try {
      const b64 = await fetchGitBlobBase64(config, resolved.entry.sha);
      if (!b64) {
        failedMedia.push({
          assetId: asset.id,
          title: asset.title || asset.filename,
          error: 'Empty media blob returned by GitHub',
        });
        return;
      }
      downloadedMedia.push({
        assetId: asset.id,
        blob: base64ToBlob(b64, asset.mimeType),
      });
    } catch (err) {
      const ghErr = err as GitHubError;
      if (ghErr.status === 401) throw err;
      failedMedia.push({
        assetId: asset.id,
        title: asset.title || asset.filename,
        error: err instanceof Error ? err.message : 'Download failed',
      });
    }
  });

  return {
    found: true,
    commitSha,
    remoteData,
    downloadedMedia,
    failedMedia,
    treePaths: treeMap,
  };
}

export interface PushResult {
  commitSha: string;
  uploadedMediaCount: number;
  mergedWithRemote: boolean;
  finalData: WorkspaceData;
  downloadedMedia: Array<{ assetId: string; blob: Blob }>;
  failedMedia: MediaDownloadFailure[];
}

export async function pushToGitHub(
  config: GitHubSyncConfig,
  localData: WorkspaceData,
  mediaBlobs: Map<string, Blob>,
  options?: { mergeBeforePush?: boolean },
): Promise<PushResult> {
  const branch = config.branch.trim() || 'main';
  const repoKey = getGitHubRepoKey(config);
  const uploadedBlobCache = new Map<string, { path: string; sha: string }>();
  const allDownloadedMedia: Array<{ assetId: string; blob: Blob }> = [];
  let totalUploadedCount = 0;

  for (let attempt = 0; attempt < 2; attempt++) {
    let headCommitSha: string | undefined;
    let baseTreeSha: string | undefined;

    try {
      const ref = await ghRequest<{ object: { sha: string } }>(
        config,
        `/git/ref/heads/${encodeBranchRef(branch)}`,
      );
      headCommitSha = ref.object.sha;
      const commit = await ghRequest<{ tree: { sha: string } }>(
        config,
        `/git/commits/${headCommitSha}`,
      );
      baseTreeSha = commit.tree.sha;
    } catch (err) {
      const status = (err as GitHubError).status;
      if (status === 409 || status === 404) {
        let isEmptyRepo = status === 409;
        if (status === 404) {
          try {
            const commits = await ghRequest<Array<{ sha: string }>>(config, '/commits?per_page=1');
            isEmptyRepo = !Array.isArray(commits) || commits.length === 0;
          } catch (cErr) {
            if ((cErr as GitHubError).status === 409) {
              isEmptyRepo = true;
            } else {
              throw cErr;
            }
          }
        }
        if (!isEmptyRepo) {
          throw new Error(
            `Branch "${branch}" does not exist in ${config.owner.trim()}/${config.repo.trim()}. Create it on GitHub or select an existing branch.`,
          );
        }
        // Empty repo: initialize cleanly with a README on target branch first
        await ghRequest(config, `/contents/README.md`, {
          method: 'PUT',
          body: JSON.stringify({
            message: 'Initialize Golden Deer Atlas research sync repository',
            content: utf8ToBase64(
              '# Golden Deer Atlas Research Vault\nSynced automatically by Golden Deer Atlas.\n',
            ),
            branch,
          }),
        });
        const ref = await ghRequest<{ object: { sha: string } }>(
          config,
          `/git/ref/heads/${encodeBranchRef(branch)}`,
        );
        headCommitSha = ref.object.sha;
        const commit = await ghRequest<{ tree: { sha: string } }>(
          config,
          `/git/commits/${headCommitSha}`,
        );
        baseTreeSha = commit.tree.sha;
      } else {
        throw err;
      }
    }

    let dataToPush = normalizeWorkspaceData(localData);
    let mergedWithRemote = false;
    let remoteTreeMap: Map<string, TreeBlobEntry> | undefined;
    let failedMedia: MediaDownloadFailure[] = [];

    const forcePull = attempt > 0;
    if ((options?.mergeBeforePush !== false || forcePull) && headCommitSha) {
      const remoteChanged =
        forcePull || !config.lastSyncedCommitSha || config.lastSyncedCommitSha !== headCommitSha;
      if (remoteChanged) {
        // Never swallow pull errors (401/403/5xx/network/JSON) — let them abort before overwriting remote
        const pull = await pullFromGitHub(config, new Set(mediaBlobs.keys()));
        remoteTreeMap = pull.treePaths;
        failedMedia = pull.failedMedia;
        if (pull.found && pull.remoteData) {
          dataToPush = mergeWorkspaceData(localData, pull.remoteData);
          mergedWithRemote = true;
          for (const item of pull.downloadedMedia) {
            mediaBlobs.set(item.assetId, item.blob);
            allDownloadedMedia.push(item);
          }
        }
      }
    }

    if (!remoteTreeMap && baseTreeSha) {
      remoteTreeMap = await fetchRepoBlobTreeMap(config, baseTreeSha);
    }
    const existingTree = remoteTreeMap || new Map<string, TreeBlobEntry>();

    type TreeWriteEntry = { path: string; mode: '100644'; type: 'blob'; sha: string | null };
    const treeEntries: TreeWriteEntry[] = [];

    const assetsToUpload: Array<{ asset: MediaAsset; targetPath: string; blob: Blob }> = [];
    const assetNextMeta = new Map<string, { githubPath?: string; githubRepoKey?: string }>();

    for (const asset of dataToPush.assets) {
      const safeExt = (asset.filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
      const defaultPath = `${SYNC_MEDIA_DIR}/${asset.id}_${safeExt}`;
      const sameRepo = !asset.githubRepoKey || asset.githubRepoKey === repoKey;
      const existingPath = asset.githubPath && sameRepo && existingTree.has(asset.githubPath)
        ? asset.githubPath
        : existingTree.has(defaultPath)
          ? defaultPath
          : undefined;

      if (existingPath) {
        assetNextMeta.set(asset.id, { githubPath: existingPath, githubRepoKey: repoKey });
        continue;
      }

      const targetPath = asset.githubPath && sameRepo ? asset.githubPath : defaultPath;
      const cachedUpload = uploadedBlobCache.get(asset.id);
      if (cachedUpload && cachedUpload.path === targetPath) {
        treeEntries.push({
          path: cachedUpload.path,
          mode: '100644',
          type: 'blob',
          sha: cachedUpload.sha,
        });
        assetNextMeta.set(asset.id, { githubPath: cachedUpload.path, githubRepoKey: repoKey });
        continue;
      }

      const blob = mediaBlobs.get(asset.id);
      if (blob) {
        assetsToUpload.push({ asset, targetPath, blob });
      } else {
        // Local blob is missing & not on remote tree: never stamp a false githubPath
        assetNextMeta.set(asset.id, { githubPath: undefined, githubRepoKey: undefined });
      }
    }

    await mapWithConcurrency(assetsToUpload, BLOB_CONCURRENCY, async ({ asset, targetPath, blob }) => {
      const b64 = await blobToBase64(blob);
      const created = await ghRequest<{ sha: string }>(config, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({ content: b64, encoding: 'base64' }),
      });
      uploadedBlobCache.set(asset.id, { path: targetPath, sha: created.sha });
      treeEntries.push({
        path: targetPath,
        mode: '100644',
        type: 'blob',
        sha: created.sha,
      });
      assetNextMeta.set(asset.id, { githubPath: targetPath, githubRepoKey: repoKey });
      totalUploadedCount++;
    });

    const updatedAssets = dataToPush.assets.map((asset) => {
      const meta = assetNextMeta.get(asset.id);
      return meta ? { ...asset, ...meta } : asset;
    });

    // Remove tombstoned/deleted media files from remote Git tree
    const activeMediaPaths = new Set(
      updatedAssets.map((a) => a.githubPath).filter((p): p is string => Boolean(p)),
    );
    for (const remotePath of existingTree.keys()) {
      if (remotePath.startsWith(`${SYNC_MEDIA_DIR}/`) && !activeMediaPaths.has(remotePath)) {
        treeEntries.push({
          path: remotePath,
          mode: '100644',
          type: 'blob',
          sha: null,
        });
      }
    }

    const finalData: WorkspaceData = {
      ...dataToPush,
      updatedAt: new Date().toISOString(),
      assets: updatedAssets,
    };

    // Upload compact workspace.json blob (keeps file small and fast)
    const wsBlob = await ghRequest<{ sha: string }>(config, '/git/blobs', {
      method: 'POST',
      body: JSON.stringify({
        content: utf8ToBase64(JSON.stringify(finalData)),
        encoding: 'base64',
      }),
    });
    treeEntries.push({
      path: SYNC_DATA_FILE,
      mode: '100644',
      type: 'blob',
      sha: wsBlob.sha,
    });

    const tree = await ghRequest<{ sha: string }>(config, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: treeEntries,
      }),
    });

    const deviceLabel = config.deviceName?.trim() || 'Golden Deer Atlas Web';
    const commit = await ghRequest<{ sha: string }>(config, '/git/commits', {
      method: 'POST',
      body: JSON.stringify({
        message: `Golden Deer Atlas sync from ${deviceLabel} (${new Date().toLocaleString()})`,
        tree: tree.sha,
        parents: headCommitSha ? [headCommitSha] : [],
      }),
    });

    try {
      await ghRequest(config, `/git/refs/heads/${encodeBranchRef(branch)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sha: commit.sha }),
      });

      return {
        commitSha: commit.sha,
        uploadedMediaCount: totalUploadedCount,
        mergedWithRemote,
        finalData,
        downloadedMedia: allDownloadedMedia,
        failedMedia,
      };
    } catch (err) {
      const status = (err as GitHubError).status;
      if (status === 422 && attempt === 0) {
        // Concurrent commit pushed while we were building ours: pull + merge and retry once
        continue;
      }
      throw err;
    }
  }

  throw new Error('GitHub sync failed after concurrent update conflict retry.');
}
