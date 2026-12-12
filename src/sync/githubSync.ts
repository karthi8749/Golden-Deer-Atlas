import { GitHubSyncConfig, WorkspaceData } from '../types/workspace';

const SYNC_DATA_FILE = 'golden-deer-data/workspace.json';
const SYNC_MEDIA_DIR = 'golden-deer-data/media';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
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

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBlob(b64: string, mimeType: string): Blob {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

async function ghRequest<T>(
  config: GitHubSyncConfig,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `https://api.github.com/repos/${config.owner.trim()}/${config.repo.trim()}${path}`;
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
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export async function testGitHubConnection(config: GitHubSyncConfig): Promise<{
  fullName: string;
  private: boolean;
  defaultBranch: string;
}> {
  const repo = await ghRequest<{ full_name: string; private: boolean; default_branch: string }>(
    config,
    '',
  );
  return {
    fullName: repo.full_name,
    private: repo.private,
    defaultBranch: repo.default_branch,
  };
}

/**
 * Timestamp-aware smart merge between two WorkspaceData snapshots.
 * Honors tombstones (`deletedIds`) so items deleted on one device stay deleted unless re-created newer.
 */
export function mergeWorkspaceData(local: WorkspaceData, remote: WorkspaceData): WorkspaceData {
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

  const remoteNewer = (remote.updatedAt || '') > (local.updatedAt || '');

  return {
    schemaVersion: Math.max(local.schemaVersion || 1, remote.schemaVersion || 1),
    updatedAt: new Date().toISOString(),
    deletedIds: mergedDeleted,
    products: mergeList(local.products, remote.products),
    stages: mergeList(local.stages, remote.stages),
    categories: mergeList(local.categories, remote.categories),
    entries: mergeList(local.entries, remote.entries),
    canvasNodes: mergeList(local.canvasNodes, remote.canvasNodes),
    canvasEdges: mergeList(local.canvasEdges, remote.canvasEdges),
    canvasStrokes: mergeList(local.canvasStrokes || [], remote.canvasStrokes || []),
    canvasArrows: mergeList(local.canvasArrows || [], remote.canvasArrows || []),
    resources: mergeList(local.resources, remote.resources),
    assets: mergeList(local.assets, remote.assets),
    contacts: mergeList(local.contacts, remote.contacts),
    exportKnowledge: mergeList(local.exportKnowledge, remote.exportKnowledge),
    financialScenarios: mergeList(local.financialScenarios, remote.financialScenarios),
    tasks: mergeList(local.tasks, remote.tasks),
    timeline: mergeList(local.timeline, remote.timeline)
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .slice(0, 400),
    resumeState:
      (remote.resumeState?.lastVisitedAt || '') > (local.resumeState?.lastVisitedAt || '')
        ? remote.resumeState
        : local.resumeState,
    settings: remoteNewer ? { ...local.settings, ...remote.settings } : local.settings,
  };
}

export interface PullResult {
  found: boolean;
  commitSha?: string;
  remoteData?: WorkspaceData;
  downloadedMedia: Array<{ assetId: string; blob: Blob }>;
}

export async function pullFromGitHub(
  config: GitHubSyncConfig,
  existingLocalAssets: Set<string>,
): Promise<PullResult> {
  const branch = config.branch.trim() || 'main';
  let commitSha: string | undefined;

  try {
    const ref = await ghRequest<{ object: { sha: string } }>(
      config,
      `/git/ref/heads/${encodeURIComponent(branch)}`,
    );
    commitSha = ref.object.sha;
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 404 || status === 409) {
      return { found: false, downloadedMedia: [] };
    }
    throw err;
  }

  let remoteData: WorkspaceData | undefined;
  try {
    const fileInfo = await ghRequest<{ sha: string; content?: string; encoding?: string }>(
      config,
      `/contents/${SYNC_DATA_FILE}?ref=${encodeURIComponent(commitSha)}`,
    );
    let rawJson = '';
    if (fileInfo.content && fileInfo.encoding === 'base64') {
      rawJson = base64ToUtf8(fileInfo.content);
    } else {
      const blob = await ghRequest<{ content: string }>(config, `/git/blobs/${fileInfo.sha}`);
      rawJson = base64ToUtf8(blob.content);
    }
    remoteData = JSON.parse(rawJson) as WorkspaceData;
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 404) {
      return { found: false, commitSha, downloadedMedia: [] };
    }
    throw err;
  }

  const downloadedMedia: Array<{ assetId: string; blob: Blob }> = [];
  for (const asset of remoteData.assets || []) {
    if (existingLocalAssets.has(asset.id)) continue;
    const path = asset.githubPath || `${SYNC_MEDIA_DIR}/${asset.id}`;
    try {
      const mediaFile = await ghRequest<{ sha: string; content?: string; encoding?: string }>(
        config,
        `/contents/${path}?ref=${encodeURIComponent(commitSha)}`,
      );
      let b64 = mediaFile.content || '';
      if (!b64) {
        const blobData = await ghRequest<{ content: string }>(config, `/git/blobs/${mediaFile.sha}`);
        b64 = blobData.content;
      }
      if (b64) {
        downloadedMedia.push({
          assetId: asset.id,
          blob: base64ToBlob(b64, asset.mimeType),
        });
      }
    } catch {
      // Non-fatal if an older media path is missing
    }
  }

  return {
    found: true,
    commitSha,
    remoteData,
    downloadedMedia,
  };
}

export interface PushResult {
  commitSha: string;
  uploadedMediaCount: number;
  mergedWithRemote: boolean;
  finalData: WorkspaceData;
}

export async function pushToGitHub(
  config: GitHubSyncConfig,
  localData: WorkspaceData,
  mediaBlobs: Map<string, Blob>,
  options?: { mergeBeforePush?: boolean },
): Promise<PushResult> {
  const branch = config.branch.trim() || 'main';
  let headCommitSha: string | undefined;
  let baseTreeSha: string | undefined;

  try {
    const ref = await ghRequest<{ object: { sha: string } }>(
      config,
      `/git/ref/heads/${encodeURIComponent(branch)}`,
    );
    headCommitSha = ref.object.sha;
    const commit = await ghRequest<{ tree: { sha: string } }>(
      config,
      `/git/commits/${headCommitSha}`,
    );
    baseTreeSha = commit.tree.sha;
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 409 || status === 404) {
      // Empty repo: initialize with a clean README on default branch first
      await ghRequest(config, `/contents/README.md`, {
        method: 'PUT',
        body: JSON.stringify({
          message: 'Initialize Golden Deer Atlas research sync repository',
          content: utf8ToBase64('# Golden Deer Atlas Research Vault\nSynced automatically by Golden Deer Atlas.\n'),
          branch,
        }),
      });
      const ref = await ghRequest<{ object: { sha: string } }>(
        config,
        `/git/ref/heads/${encodeURIComponent(branch)}`,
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

  // Pull & merge remote first if requested or if remote commit moved ahead
  let dataToPush = { ...localData };
  let mergedWithRemote = false;

  if (options?.mergeBeforePush !== false && headCommitSha) {
    const remoteChanged =
      config.lastSyncedCommitSha && config.lastSyncedCommitSha !== headCommitSha;
    if (remoteChanged || !config.lastSyncedCommitSha) {
      try {
        const pull = await pullFromGitHub(config, new Set(mediaBlobs.keys()));
        if (pull.found && pull.remoteData) {
          dataToPush = mergeWorkspaceData(localData, pull.remoteData);
          mergedWithRemote = true;
          for (const item of pull.downloadedMedia) {
            mediaBlobs.set(item.assetId, item.blob);
          }
        }
      } catch {
        // Proceed with local data if remote file does not exist yet
      }
    }
  }

  // Create blobs for any media asset not yet marked with githubPath
  const treeEntries: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
  let uploadedMediaCount = 0;

  const updatedAssets = await Promise.all(
    dataToPush.assets.map(async (asset) => {
      const safeExt = asset.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const targetPath = asset.githubPath || `${SYNC_MEDIA_DIR}/${asset.id}_${safeExt}`;
      const blob = mediaBlobs.get(asset.id);
      if (blob && !asset.githubPath) {
        const b64 = await blobToBase64(blob);
        const created = await ghRequest<{ sha: string }>(config, `/git/blobs`, {
          method: 'POST',
          body: JSON.stringify({ content: b64, encoding: 'base64' }),
        });
        treeEntries.push({
          path: targetPath,
          mode: '100644',
          type: 'blob',
          sha: created.sha,
        });
        uploadedMediaCount++;
        return { ...asset, githubPath: targetPath };
      }
      return { ...asset, githubPath: asset.githubPath || targetPath };
    }),
  );

  const finalData: WorkspaceData = {
    ...dataToPush,
    updatedAt: new Date().toISOString(),
    assets: updatedAssets,
  };

  // Upload workspace.json blob
  const wsBlob = await ghRequest<{ sha: string }>(config, `/git/blobs`, {
    method: 'POST',
    body: JSON.stringify({
      content: utf8ToBase64(JSON.stringify(finalData, null, 2)),
      encoding: 'base64',
    }),
  });
  treeEntries.push({
    path: SYNC_DATA_FILE,
    mode: '100644',
    type: 'blob',
    sha: wsBlob.sha,
  });

  // Create atomic Git tree & commit
  const tree = await ghRequest<{ sha: string }>(config, `/git/trees`, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });

  const deviceLabel = config.deviceName?.trim() || 'Golden Deer Atlas Web';
  const commit = await ghRequest<{ sha: string }>(config, `/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message: `Golden Deer Atlas sync from ${deviceLabel} (${new Date().toLocaleString()})`,
      tree: tree.sha,
      parents: headCommitSha ? [headCommitSha] : [],
    }),
  });

  await ghRequest(config, `/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha }),
  });

  return {
    commitSha: commit.sha,
    uploadedMediaCount,
    mergedWithRemote,
    finalData,
  };
}
