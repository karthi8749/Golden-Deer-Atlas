import { WorkspaceData } from '../types/workspace';
import { extractDomain, normalizeUrl, sanitizeExternalUrl } from '../utils/format';
import { nowIso } from '../utils/id';

const DB_NAME = 'GoldenDeerDB';
const DB_VERSION = 1;
const STORE_WORKSPACE = 'workspace';
const STORE_MEDIA = 'mediaBlobs';
const WORKSPACE_KEY = 'current';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB practical cap for IndexedDB & GitHub Blobs API
const MAX_RAW_IMAGE_DECODE_BYTES = 50 * 1024 * 1024;

let dbPromise: Promise<IDBDatabase> | null = null;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v.filter((item) => isRecord(item)) as T[]) : [];
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [];
}

function sanitizeStoredUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return sanitizeExternalUrl(trimmed);
  }
  return normalizeUrl(trimmed);
}

export function createInitialWorkspaceData(): WorkspaceData {
  const now = nowIso();
  const baseline = '2026-01-01T00:00:00.000Z';
  return {
    schemaVersion: 1,
    updatedAt: baseline,
    deletedIds: {},
    products: [
      {
        id: 'prod_cocopeat_init',
        name: 'Cocopeat',
        description: '',
        tags: ['Coir', 'Export'],
        targetCountries: [],
        researchStartDate: now.slice(0, 10),
        status: 'Exploring',
        archived: false,
        pendingQuestions: '',
        nextPlannedAction: '',
        createdAt: baseline,
        updatedAt: baseline,
      },
    ],
    stages: [],
    categories: [],
    entries: [],
    canvasNodes: [],
    canvasEdges: [],
    canvasStrokes: [],
    canvasArrows: [],
    resources: [],
    assets: [],
    contacts: [],
    exportKnowledge: [],
    financialScenarios: [],
    tasks: [],
    timeline: [],
    resumeState: {
      lastProductId: 'prod_cocopeat_init',
      lastTab: 'categories',
      lastVisitedAt: now,
    },
    settings: {
      theme: 'light',
      businessName: 'Golden Deer Atlas',
      ownerNote: 'Personal Export Business Research & Intelligence',
      defaultCurrency: 'USD',
      sidebarCollapsed: false,
      demoBannerDismissed: false,
    },
  };
}

/**
 * Normalizes loaded, synced, or imported workspace JSON into a safe, strict WorkspaceData shape,
 * stripping unknown wrapper fields and sanitizing external URLs.
 */
export function normalizeWorkspaceData(raw: unknown): WorkspaceData {
  const defaults = createInitialWorkspaceData();
  if (!isRecord(raw)) {
    throw new Error('Workspace data is not a valid object.');
  }

  const deletedIds: Record<string, string> = {};
  if (isRecord(raw.deletedIds)) {
    for (const [k, v] of Object.entries(raw.deletedIds)) {
      if (typeof v === 'string' && v) {
        deletedIds[k] = v;
      }
    }
  }

  const products = asArray<WorkspaceData['products'][number]>(raw.products).map((p) => ({
    ...p,
    description: typeof p.description === 'string' ? p.description : '',
    tags: asStringArray(p.tags),
    targetCountries: asStringArray(p.targetCountries),
    status: typeof p.status === 'string' && p.status ? p.status : 'Exploring',
    archived: Boolean(p.archived),
    pendingQuestions: typeof p.pendingQuestions === 'string' ? p.pendingQuestions : '',
    nextPlannedAction: typeof p.nextPlannedAction === 'string' ? p.nextPlannedAction : '',
  }));

  const entries = asArray<WorkspaceData['entries'][number]>(raw.entries).map((e) => ({
    ...e,
    content: typeof e.content === 'string' ? e.content : '',
    customFields: Array.isArray(e.customFields) ? e.customFields.filter(isRecord) : [],
    tags: asStringArray(e.tags),
    linkedResourceIds: asStringArray(e.linkedResourceIds),
    linkedAssetIds: asStringArray(e.linkedAssetIds),
    revisions: Array.isArray(e.revisions)
      ? e.revisions.filter(isRecord).map((r) => ({
          ...r,
          customFields: Array.isArray(r.customFields) ? r.customFields.filter(isRecord) : [],
        }))
      : [],
  }));

  const canvasNodes = asArray<WorkspaceData['canvasNodes'][number]>(raw.canvasNodes).map((n) => ({
    ...n,
    title: typeof n.title === 'string' ? n.title : '',
    body: typeof n.body === 'string' ? n.body : '',
    x: typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : 0,
    y: typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : 0,
    customFields: Array.isArray(n.customFields) ? n.customFields.filter(isRecord) : [],
  }));

  const canvasStrokes = asArray<WorkspaceData['canvasStrokes'][number]>(raw.canvasStrokes).map((s) => ({
    ...s,
    points: Array.isArray(s.points)
      ? s.points.filter(
          (pt): pt is { x: number; y: number } =>
            isRecord(pt) && typeof pt.x === 'number' && typeof pt.y === 'number',
        )
      : [],
  }));

  const resources = asArray<WorkspaceData['resources'][number]>(raw.resources).map((r) => {
    const cleanUrl = sanitizeStoredUrl(r.url);
    return {
      ...r,
      url: cleanUrl,
      domain: cleanUrl ? extractDomain(cleanUrl) || (typeof r.domain === 'string' ? r.domain : '') : '',
      takeaway: typeof r.takeaway === 'string' ? r.takeaway : '',
      sourceType: typeof r.sourceType === 'string' && r.sourceType ? r.sourceType : 'Website',
      tags: asStringArray(r.tags),
      reviewed: Boolean(r.reviewed),
    };
  });

  const assets = asArray<WorkspaceData['assets'][number]>(raw.assets).map((a) => ({
    ...a,
    tags: asStringArray(a.tags),
    caption: typeof a.caption === 'string' ? a.caption : '',
    title: typeof a.title === 'string' ? a.title : a.filename || 'Untitled file',
  }));

  const contacts = asArray<WorkspaceData['contacts'][number]>(raw.contacts).map((c) => {
    const cleanWebsite = c.website ? sanitizeStoredUrl(c.website) : '';
    return {
      ...c,
      website: cleanWebsite || undefined,
      notes: typeof c.notes === 'string' ? c.notes : '',
      customFields: Array.isArray(c.customFields) ? c.customFields.filter(isRecord) : [],
      linkedAssetIds: asStringArray(c.linkedAssetIds),
      linkedResourceIds: asStringArray(c.linkedResourceIds),
    };
  });

  const exportKnowledge = asArray<WorkspaceData['exportKnowledge'][number]>(raw.exportKnowledge).map((k) => ({
    ...k,
    summary: typeof k.summary === 'string' ? k.summary : '',
    content: typeof k.content === 'string' ? k.content : '',
    productIds: asStringArray(k.productIds),
    tags: asStringArray(k.tags),
    customFields: Array.isArray(k.customFields) ? k.customFields.filter(isRecord) : [],
    linkedResourceIds: asStringArray(k.linkedResourceIds),
    linkedAssetIds: asStringArray(k.linkedAssetIds),
  }));

  const financialScenarios = asArray<WorkspaceData['financialScenarios'][number]>(raw.financialScenarios).map(
    (f) => ({
      ...f,
      notes: typeof f.notes === 'string' ? f.notes : '',
      costItems: Array.isArray(f.costItems) ? f.costItems.filter(isRecord) : [],
    }),
  );

  const rawSettings = isRecord(raw.settings) ? raw.settings : {};
  const settings: WorkspaceData['settings'] = {
    theme: rawSettings.theme === 'dark' ? 'dark' : 'light',
    businessName:
      typeof rawSettings.businessName === 'string' && rawSettings.businessName
        ? rawSettings.businessName
        : defaults.settings.businessName,
    ownerNote:
      typeof rawSettings.ownerNote === 'string' ? rawSettings.ownerNote : defaults.settings.ownerNote,
    defaultCurrency:
      typeof rawSettings.defaultCurrency === 'string' && rawSettings.defaultCurrency
        ? rawSettings.defaultCurrency
        : defaults.settings.defaultCurrency,
    sidebarCollapsed: Boolean(rawSettings.sidebarCollapsed),
    demoBannerDismissed: Boolean(rawSettings.demoBannerDismissed),
    ...(isRecord(rawSettings.staleDefaults)
      ? {
          staleDefaults: {
            quoteDays:
              typeof rawSettings.staleDefaults.quoteDays === 'number' && rawSettings.staleDefaults.quoteDays > 0
                ? rawSettings.staleDefaults.quoteDays
                : 14,
            freightDays:
              typeof rawSettings.staleDefaults.freightDays === 'number' && rawSettings.staleDefaults.freightDays > 0
                ? rawSettings.staleDefaults.freightDays
                : 30,
            policyDays:
              typeof rawSettings.staleDefaults.policyDays === 'number' && rawSettings.staleDefaults.policyDays > 0
                ? rawSettings.staleDefaults.policyDays
                : 180,
            generalDays:
              typeof rawSettings.staleDefaults.generalDays === 'number' && rawSettings.staleDefaults.generalDays > 0
                ? rawSettings.staleDefaults.generalDays
                : 90,
          },
        }
      : {}),
  };

  const rawResume = isRecord(raw.resumeState) ? raw.resumeState : {};
  const resumeState: WorkspaceData['resumeState'] = {
    lastProductId: typeof rawResume.lastProductId === 'string' ? rawResume.lastProductId : undefined,
    lastTab: typeof rawResume.lastTab === 'string' ? (rawResume.lastTab as WorkspaceData['resumeState']['lastTab']) : undefined,
    lastCategoryId: typeof rawResume.lastCategoryId === 'string' ? rawResume.lastCategoryId : undefined,
    lastEntryId: typeof rawResume.lastEntryId === 'string' ? rawResume.lastEntryId : undefined,
    lastVisitedAt: typeof rawResume.lastVisitedAt === 'string' ? rawResume.lastVisitedAt : undefined,
  };

  return {
    schemaVersion:
      typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion) ? raw.schemaVersion : 1,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso(),
    deletedIds,
    dismissedConflictKeys: asStringArray(raw.dismissedConflictKeys),
    products,
    stages: asArray(raw.stages),
    categories: asArray(raw.categories),
    entries,
    canvasNodes,
    canvasEdges: asArray(raw.canvasEdges),
    canvasStrokes,
    canvasArrows: asArray(raw.canvasArrows),
    resources,
    assets,
    contacts,
    exportKnowledge,
    financialScenarios,
    tasks: asArray(raw.tasks),
    timeline: asArray(raw.timeline),
    resumeState,
    settings,
  };
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB is unavailable in this browser environment.'));
      return;
    }

    let settled = false;
    let blockedTimer: number | undefined;
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    const clearTimer = () => {
      if (blockedTimer !== undefined) {
        window.clearTimeout(blockedTimer);
        blockedTimer = undefined;
      }
    };

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WORKSPACE)) {
        db.createObjectStore(STORE_WORKSPACE);
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA);
      }
    };

    req.onblocked = () => {
      if (blockedTimer === undefined) {
        blockedTimer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            dbPromise = null;
            reject(
              new Error('Local database is blocked by another open tab. Please close other Golden Deer tabs and reload.'),
            );
          }
        }, 2000);
      }
    };

    req.onsuccess = () => {
      clearTimer();
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      if (!settled) {
        settled = true;
        resolve(db);
      } else {
        db.close();
      }
    };

    req.onerror = () => {
      clearTimer();
      if (!settled) {
        settled = true;
        dbPromise = null;
        reject(req.error || new Error('Failed to open local IndexedDB database.'));
      }
    };
  });

  return dbPromise;
}

export async function loadWorkspaceFromDb(): Promise<WorkspaceData> {
  const db = await openDb();
  const result = await new Promise<unknown>((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_WORKSPACE, 'readonly');
    const store = tx.objectStore(STORE_WORKSPACE);
    const req = store.get(WORKSPACE_KEY);
    let value: unknown = undefined;

    req.onsuccess = () => {
      value = req.result;
    };
    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to read workspace from IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('IndexedDB workspace read aborted.'));
      }
    };
  });

  if (result === undefined) {
    const initial = createInitialWorkspaceData();
    try {
      const savedTheme = localStorage.getItem('golden_deer_theme_v1');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        initial.settings.theme = savedTheme;
      }
    } catch {
      // ignore
    }
    await saveWorkspaceToDb(initial);
    return initial;
  }

  if (!isRecord(result) || !Array.isArray(result.products)) {
    throw new Error('Stored workspace data in IndexedDB is corrupted.');
  }

  return normalizeWorkspaceData(result);
}

export async function saveWorkspaceToDb(data: WorkspaceData): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_WORKSPACE, 'readwrite');
    const store = tx.objectStore(STORE_WORKSPACE);
    const req = store.put(data, WORKSPACE_KEY);

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to save workspace to IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Workspace save transaction aborted.'));
      }
    };
  });
}

export async function saveMediaBlob(assetId: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.put(blob, assetId);

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to store media file in IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media save transaction aborted.'));
      }
    };
  });
}

export async function loadMediaBlob(assetId: string): Promise<Blob | null> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.get(assetId);
    let result: Blob | null = null;

    req.onsuccess = () => {
      result = (req.result as Blob) || null;
    };
    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to read media file from IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media read transaction aborted.'));
      }
    };
  });
}

export async function deleteMediaBlob(assetId: string): Promise<void> {
  await deleteMediaBlobs([assetId]);
}

export async function deleteMediaBlobs(assetIds: string[]): Promise<void> {
  if (assetIds.length === 0) return;
  const uniqueIds = Array.from(new Set(assetIds));
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);

    for (const id of uniqueIds) {
      store.delete(id);
    }

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Failed to delete media files from IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media delete transaction aborted.'));
      }
    };
  });
}

export async function getExistingMediaBlobIds(): Promise<Set<string>> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.getAllKeys();
    const keys = new Set<string>();

    req.onsuccess = () => {
      for (const k of req.result || []) {
        if (typeof k === 'string') keys.add(k);
      }
    };
    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve(keys);
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to list stored media keys.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media key listing aborted.'));
      }
    };
  });
}

export async function pruneMediaBlobs(keepAssetIds: Set<string>): Promise<void> {
  const existingKeys = await getExistingMediaBlobIds();
  const stale: string[] = [];
  for (const key of existingKeys) {
    if (!keepAssetIds.has(key)) stale.push(key);
  }
  if (stale.length > 0) {
    await deleteMediaBlobs(stale);
  }
}

export async function loadAllMediaBlobs(assetIds: string[]): Promise<Map<string, Blob>> {
  const map = new Map<string, Blob>();
  if (assetIds.length === 0) return map;
  const uniqueIds = Array.from(new Set(assetIds));
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const store = tx.objectStore(STORE_MEDIA);

    for (const id of uniqueIds) {
      const req = store.get(id);
      req.onsuccess = () => {
        if (req.result) {
          map.set(id, req.result as Blob);
        }
      };
    }

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve(map);
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Failed to load media blobs from IndexedDB.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media batch load aborted.'));
      }
    };
  });
}

export async function clearAllMediaBlobs(): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    let settled = false;
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.clear();

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || req.error || new Error('Failed to clear media store.'));
      }
    };
    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error('Media clear transaction aborted.'));
      }
    };
  });
}

export async function checkStorageQuotaForBytes(bytesNeeded: number): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
  try {
    const est = await navigator.storage.estimate();
    if (typeof est.quota === 'number' && typeof est.usage === 'number') {
      const available = est.quota - est.usage;
      // Leave a small 256 KB buffer for workspace metadata writes
      if (available >= 0 && bytesNeeded + 256 * 1024 > available) {
        throw new Error(
          'Not enough browser storage space left for this upload. Export a backup and remove unused large files.',
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('browser storage space')) {
      throw err;
    }
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x4000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBlob(b64: string, mimeType: string): Blob {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

function replaceFilenameExtension(filename: string, mimeType: string): string {
  const extMap: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'image/png': '.png',
  };
  const nextExt = extMap[mimeType];
  if (!nextExt) return filename;
  const trimmed = (filename || 'image').trim();
  if (/\.[a-z0-9]+$/i.test(trimmed)) {
    return trimmed.replace(/\.[a-z0-9]+$/i, nextExt);
  }
  return `${trimmed}${nextExt}`;
}

function canvasHasAlpha(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

/**
 * Compresses large mobile/camera images cleanly to keep IndexedDB & GitHub Sync snappy
 * while preserving PNG transparency, animated GIFs, SVGs, and enforcing size/quota limits.
 */
export async function prepareUploadBlob(
  file: File,
): Promise<{ blob: Blob; mimeType: string; sizeBytes: number; filename: string }> {
  const mime = file.type || 'application/octet-stream';
  const originalName = file.name || 'file';

  const isCompressibleImage =
    mime.startsWith('image/') && mime !== 'image/svg+xml' && mime !== 'image/gif';

  if (!isCompressibleImage) {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('File exceeds 25 MB limit. Please compress or split it before uploading.');
    }
    await checkStorageQuotaForBytes(file.size);
    return { blob: file, mimeType: mime, sizeBytes: file.size, filename: originalName };
  }

  if (file.size > MAX_RAW_IMAGE_DECODE_BYTES) {
    throw new Error('Image exceeds 50 MB raw limit. Please resize it before uploading.');
  }

  if (file.size <= 450 * 1024) {
    await checkStorageQuotaForBytes(file.size);
    return { blob: file, mimeType: mime, sizeBytes: file.size, filename: originalName };
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (file.size > MAX_UPLOAD_BYTES) {
        throw new Error('File exceeds 25 MB limit and could not be resized.');
      }
      await checkStorageQuotaForBytes(file.size);
      return { blob: file, mimeType: mime, sizeBytes: file.size, filename: originalName };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    const hasAlpha = mime !== 'image/jpeg' && canvasHasAlpha(ctx, width, height);

    if (hasAlpha) {
      // Try lossy WebP (preserves alpha & compresses well); fall back to PNG if unsupported/larger
      const webp = await canvasToBlob(canvas, 'image/webp', 0.86);
      if (webp && webp.type === 'image/webp' && webp.size < file.size && webp.size <= MAX_UPLOAD_BYTES) {
        await checkStorageQuotaForBytes(webp.size);
        return {
          blob: webp,
          mimeType: 'image/webp',
          sizeBytes: webp.size,
          filename: replaceFilenameExtension(originalName, 'image/webp'),
        };
      }
      const png = await canvasToBlob(canvas, 'image/png');
      if (png && png.size < file.size && png.size <= MAX_UPLOAD_BYTES) {
        await checkStorageQuotaForBytes(png.size);
        return {
          blob: png,
          mimeType: 'image/png',
          sizeBytes: png.size,
          filename: replaceFilenameExtension(originalName, 'image/png'),
        };
      }
    } else {
      const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.84);
      if (jpeg && jpeg.size < file.size && jpeg.size <= MAX_UPLOAD_BYTES) {
        await checkStorageQuotaForBytes(jpeg.size);
        return {
          blob: jpeg,
          mimeType: 'image/jpeg',
          sizeBytes: jpeg.size,
          filename: replaceFilenameExtension(originalName, 'image/jpeg'),
        };
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('browser storage space')) {
      throw err;
    }
    // Fallback to raw file if browser cannot decode
  } finally {
    bitmap?.close();
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image exceeds 25 MB limit even after compression attempt.');
  }
  await checkStorageQuotaForBytes(file.size);
  return { blob: file, mimeType: mime, sizeBytes: file.size, filename: originalName };
}
