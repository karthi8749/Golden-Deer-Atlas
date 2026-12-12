import { WorkspaceData } from '../types/workspace';
import { nowIso } from '../utils/id';

const DB_NAME = 'GoldenDeerDB';
const DB_VERSION = 1;
const STORE_WORKSPACE = 'workspace';
const STORE_MEDIA = 'mediaBlobs';
const WORKSPACE_KEY = 'current';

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
        description: 'Initial export product workspace — add your own categories, notes, links, and photos here.',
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

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WORKSPACE)) {
        db.createObjectStore(STORE_WORKSPACE);
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadWorkspaceFromDb(): Promise<WorkspaceData> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_WORKSPACE, 'readonly');
      const store = tx.objectStore(STORE_WORKSPACE);
      const req = store.get(WORKSPACE_KEY);
      req.onsuccess = () => {
        if (req.result) {
          const loaded = req.result as WorkspaceData;
          resolve({
            ...loaded,
            canvasStrokes: loaded.canvasStrokes || [],
          });
        } else {
          const initial = createInitialWorkspaceData();
          saveWorkspaceToDb(initial).then(() => resolve(initial)).catch(() => resolve(initial));
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return createInitialWorkspaceData();
  }
}

export async function saveWorkspaceToDb(data: WorkspaceData): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORKSPACE, 'readwrite');
    const store = tx.objectStore(STORE_WORKSPACE);
    const req = store.put(data, WORKSPACE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(assetId: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.put(blob, assetId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadMediaBlob(assetId: string): Promise<Blob | null> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.get(assetId);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMediaBlob(assetId: string): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.delete(assetId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllMediaBlobs(assetIds: string[]): Promise<Map<string, Blob>> {
  const map = new Map<string, Blob>();
  for (const id of assetIds) {
    const blob = await loadMediaBlob(id);
    if (blob) map.set(id, blob);
  }
  return map;
}

export async function clearAllMediaBlobs(): Promise<void> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Compresses large mobile/camera images cleanly to keep IndexedDB & GitHub Sync snappy
 * while keeping crisp readability for sample photos and spec sheets.
 */
export async function prepareUploadBlob(file: File): Promise<{ blob: Blob; mimeType: string; sizeBytes: number }> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size <= 450 * 1024) {
    return { blob: file, mimeType: file.type || 'application/octet-stream', sizeBytes: file.size };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { blob: file, mimeType: file.type, sizeBytes: file.size };
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.84),
    );
    if (compressed && compressed.size < file.size) {
      return { blob: compressed, mimeType: 'image/jpeg', sizeBytes: compressed.size };
    }
  } catch {
    // Fallback to raw file if browser cannot decode
  }
  return { blob: file, mimeType: file.type || 'application/octet-stream', sizeBytes: file.size };
}
