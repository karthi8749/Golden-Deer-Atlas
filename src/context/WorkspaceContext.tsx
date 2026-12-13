import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CanvasArrow,
  CanvasEdge,
  CanvasNode,
  CanvasStroke,
  ExportKnowledgeItem,
  FinancialScenario,
  GitHubSyncConfig,
  MediaAsset,
  NavSection,
  Product,
  ProductTab,
  ResearchCategory,
  ResearchEntry,
  ResearchStage,
  ResearchTask,
  SavedResource,
  TimelineEvent,
  TradeContact,
  WorkspaceData,
} from '../types/workspace';
import {
  clearAllMediaBlobs,
  createInitialWorkspaceData,
  deleteMediaBlob,
  loadAllMediaBlobs,
  loadMediaBlob,
  loadWorkspaceFromDb,
  prepareUploadBlob,
  saveMediaBlob,
  saveWorkspaceToDb,
} from '../db/indexedDb';
import { buildDemoShowcaseData } from '../db/demoData';
import {
  mergeWorkspaceData,
  pullFromGitHub,
  pushToGitHub,
  testGitHubConnection,
} from '../sync/githubSync';
import { extractDomain, normalizeUrl } from '../utils/format';
import { createId, nowIso } from '../utils/id';

const GITHUB_CONFIG_KEY = 'golden_deer_github_config_v1';
const UNSYNCED_KEY = 'golden_deer_has_unsynced_v1';

const DEFAULT_GH_CONFIG: GitHubSyncConfig = {
  owner: '',
  repo: '',
  branch: 'main',
  token: '',
  deviceName:
    typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
      ? 'Mobile'
      : 'Laptop',
};

export interface ToastItem {
  id: string;
  type: 'info' | 'success' | 'error';
  message: string;
}

export interface RouteState {
  section: NavSection;
  productId?: string;
  productTab: ProductTab;
  categoryId?: string;
  entryId?: string;
}

function parseHash(): RouteState {
  const raw = typeof window !== 'undefined' ? window.location.hash.replace(/^#\/?/, '') : '';
  if (!raw) return { section: 'dashboard', productTab: 'categories' };
  const parts = raw.split('/').map((s) => decodeURIComponent(s));

  if (parts[0] === 'product' && parts[1]) {
    const validTabs: ProductTab[] = [
      'categories',
      'overview',
      'canvas',
      'timeline',
      'notes',
      'resources',
      'media',
      'suppliers',
      'buyers',
      'financials',
    ];
    const tab = validTabs.includes(parts[2] as ProductTab) ? (parts[2] as ProductTab) : 'categories';
    return {
      section: 'product-workspace',
      productId: parts[1],
      productTab: tab,
      categoryId: parts[3] || undefined,
      entryId: parts[4] || undefined,
    };
  }

  const validSections: NavSection[] = [
    'dashboard',
    'products',
    'timeline',
    'library',
    'resources',
    'visuals',
    'contacts',
    'export-knowledge',
    'financials',
    'tasks',
    'settings',
  ];
  const sec = validSections.includes(parts[0] as NavSection) ? (parts[0] as NavSection) : 'dashboard';
  return { section: sec, productTab: 'categories' };
}

function buildHash(r: RouteState): string {
  if (r.section === 'product-workspace' && r.productId) {
    const segs = ['product', encodeURIComponent(r.productId), r.productTab || 'categories'];
    if (r.categoryId) segs.push(encodeURIComponent(r.categoryId));
    if (r.entryId) segs.push(encodeURIComponent(r.entryId));
    return `#/${segs.join('/')}`;
  }
  return `#/${r.section}`;
}

interface WorkspaceContextValue {
  data: WorkspaceData;
  hydrated: boolean;
  route: RouteState;
  navigate: (next: Partial<RouteState> & { section?: NavSection }) => void;
  openProduct: (productId: string, tab?: ProductTab, categoryId?: string, entryId?: string) => void;
  resumeResearch: () => void;

  // Toasts & Modals
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Theme & Settings
  toggleTheme: () => void;
  updateSettings: (patch: Partial<WorkspaceData['settings']>) => void;

  // Products & Stages
  addProduct: (input: {
    name: string;
    description?: string;
    tags?: string[];
    targetCountries?: string[];
    researchStartDate?: string;
    status?: string;
    coverFile?: File | null;
    starterCategories?: string[];
  }) => Promise<Product>;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => Promise<void>;
  addStage: (productId: string, title: string) => ResearchStage;
  toggleStage: (stageId: string) => void;
  deleteStage: (stageId: string) => void;

  // Categories
  addCategory: (productId: string, name: string, description?: string) => ResearchCategory;
  updateCategory: (id: string, patch: Partial<ResearchCategory>) => void;
  deleteCategory: (id: string) => void;

  // Entries & Revisions
  addEntry: (input: Omit<ResearchEntry, 'id' | 'revisions' | 'createdAt' | 'updatedAt'>) => ResearchEntry;
  updateEntry: (
    id: string,
    patch: Partial<ResearchEntry>,
    options?: { saveRevision?: boolean; changeSummary?: string },
  ) => void;
  saveEntrySnapshot: (id: string, changeSummary?: string) => void;
  deleteEntry: (id: string) => void;

  // Visual Canvas
  addCanvasNode: (node: Omit<CanvasNode, 'id' | 'updatedAt'>) => CanvasNode;
  updateCanvasNode: (id: string, patch: Partial<CanvasNode>) => void;
  deleteCanvasNode: (id: string) => void;
  addCanvasEdge: (edge: Omit<CanvasEdge, 'id' | 'updatedAt'>) => CanvasEdge;
  updateCanvasEdge: (id: string, patch: Partial<CanvasEdge>) => void;
  deleteCanvasEdge: (id: string) => void;
  addCanvasStroke: (stroke: Omit<CanvasStroke, 'id' | 'updatedAt'>) => CanvasStroke;
  deleteCanvasStroke: (id: string) => void;
  clearCanvasStrokes: (productId: string, categoryId?: string) => void;
  addCanvasArrow: (arrow: Omit<CanvasArrow, 'id' | 'updatedAt'>) => CanvasArrow;
  updateCanvasArrow: (id: string, patch: Partial<CanvasArrow>) => void;
  deleteCanvasArrow: (id: string) => void;

  // Saved Resources
  addResource: (input: {
    title?: string;
    url: string;
    sourceType?: string;
    takeaway?: string;
    productId?: string;
    categoryId?: string;
    tags?: string[];
  }) => SavedResource;
  updateResource: (id: string, patch: Partial<SavedResource>) => void;
  deleteResource: (id: string) => void;

  // Media Assets (Images & Documents)
  uploadAsset: (
    file: File,
    meta: { title?: string; caption?: string; productId?: string; categoryId?: string; tags?: string[] },
  ) => Promise<MediaAsset>;
  updateAsset: (id: string, patch: Partial<MediaAsset>) => void;
  deleteAsset: (id: string) => Promise<void>;
  getAssetBlobUrl: (assetId: string) => Promise<string | null>;

  // Contacts (Suppliers & Buyers)
  addContact: (input: Omit<TradeContact, 'id' | 'createdAt' | 'updatedAt'>) => TradeContact;
  updateContact: (id: string, patch: Partial<TradeContact>) => void;
  deleteContact: (id: string) => void;

  // Export Knowledge
  addKnowledgeItem: (input: Omit<ExportKnowledgeItem, 'id' | 'createdAt' | 'updatedAt'>) => ExportKnowledgeItem;
  updateKnowledgeItem: (id: string, patch: Partial<ExportKnowledgeItem>) => void;
  deleteKnowledgeItem: (id: string) => void;

  // Financials
  addFinancialScenario: (input: Omit<FinancialScenario, 'id' | 'createdAt' | 'updatedAt'>) => FinancialScenario;
  updateFinancialScenario: (id: string, patch: Partial<FinancialScenario>) => void;
  deleteFinancialScenario: (id: string) => void;

  // Tasks
  addTask: (input: Omit<ResearchTask, 'id' | 'createdAt' | 'updatedAt'>) => ResearchTask;
  updateTask: (id: string, patch: Partial<ResearchTask>) => void;
  deleteTask: (id: string) => void;

  // Demo & Backup
  loadDemoShowcase: () => Promise<void>;
  resetWorkspace: () => Promise<void>;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => Promise<void>;

  // GitHub Two-Way Sync
  githubConfig: GitHubSyncConfig;
  saveGitHubConfig: (cfg: GitHubSyncConfig) => void;
  hasUnsyncedChanges: boolean;
  syncing: boolean;
  testGitHub: (cfg?: GitHubSyncConfig) => Promise<string>;
  uploadToGitHub: () => Promise<void>;
  refreshFromGitHub: (mode?: 'merge' | 'replace') => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<WorkspaceData>(() => createInitialWorkspaceData());
  const [hydrated, setHydrated] = useState(false);
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState<boolean>(() => {
    try {
      return localStorage.getItem(UNSYNCED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [githubConfig, setGithubConfig] = useState<GitHubSyncConfig>(() => {
    try {
      const saved = localStorage.getItem(GITHUB_CONFIG_KEY);
      if (saved) return { ...DEFAULT_GH_CONFIG, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_GH_CONFIG;
  });

  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const dataRef = useRef<WorkspaceData>(data);
  dataRef.current = data;

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = createId('toast');
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load workspace from IndexedDB on boot
  useEffect(() => {
    let active = true;
    loadWorkspaceFromDb().then((loaded) => {
      if (!active) return;
      setData(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme attribute to document root & cache for zero-flash splash
  useEffect(() => {
    const theme = data.settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('golden_deer_theme_v1', theme);
    } catch {
      // ignore
    }
  }, [data.settings.theme]);

  // Listen to browser hash back/forward navigation
  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const markDirty = useCallback((dirty = true) => {
    setHasUnsyncedChanges(dirty);
    try {
      localStorage.setItem(UNSYNCED_KEY, dirty ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, []);

  const commitData = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData, options?: { markUnsynced?: boolean }) => {
      setData((prev) => {
        const next = updater(prev);
        const stamped: WorkspaceData = {
          ...next,
          updatedAt: nowIso(),
        };
        saveWorkspaceToDb(stamped).catch(() => {});
        return stamped;
      });
      if (options?.markUnsynced !== false) {
        markDirty(true);
      }
    },
    [markDirty],
  );

  const navigate = useCallback(
    (next: Partial<RouteState> & { section?: NavSection }) => {
      setRoute((prev) => {
        const merged: RouteState = {
          section: next.section ?? prev.section,
          productId: next.productId !== undefined ? next.productId : prev.productId,
          productTab: next.productTab ?? prev.productTab ?? 'categories',
          categoryId: next.categoryId,
          entryId: next.entryId,
        };
        const targetHash = buildHash(merged);
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        }
        return merged;
      });
    },
    [],
  );

  const openProduct = useCallback(
    (productId: string, tab: ProductTab = 'categories', categoryId?: string, entryId?: string) => {
      const nextRoute: RouteState = {
        section: 'product-workspace',
        productId,
        productTab: tab,
        categoryId,
        entryId,
      };
      setRoute(nextRoute);
      window.location.hash = buildHash(nextRoute);

      setData((prev) => {
        const next: WorkspaceData = {
          ...prev,
          resumeState: {
            lastProductId: productId,
            lastTab: tab,
            lastCategoryId: categoryId,
            lastEntryId: entryId || prev.resumeState.lastEntryId,
            lastVisitedAt: nowIso(),
          },
        };
        saveWorkspaceToDb(next).catch(() => {});
        return next;
      });
    },
    [],
  );

  const resumeResearch = useCallback(() => {
    const r = dataRef.current.resumeState;
    const targetProduct =
      dataRef.current.products.find((p) => p.id === r.lastProductId && !p.archived) ||
      dataRef.current.products.find((p) => !p.archived);
    if (!targetProduct) {
      navigate({ section: 'products' });
      return;
    }
    const validCat = r.lastCategoryId && dataRef.current.categories.some((c) => c.id === r.lastCategoryId)
      ? r.lastCategoryId
      : undefined;
    openProduct(targetProduct.id, r.lastTab || 'categories', validCat, r.lastEntryId);
  }, [navigate, openProduct]);

  const appendTimeline = (
    prev: WorkspaceData,
    ev: Omit<TimelineEvent, 'id' | 'timestamp'>,
  ): TimelineEvent[] => {
    const item: TimelineEvent = { ...ev, id: createId('tl'), timestamp: nowIso() };
    return [item, ...prev.timeline].slice(0, 400);
  };

  // Theme & Settings
  const toggleTheme = useCallback(() => {
    commitData(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
        },
      }),
      { markUnsynced: false },
    );
  }, [commitData]);

  const updateSettings = useCallback(
    (patch: Partial<WorkspaceData['settings']>) => {
      commitData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commitData],
  );

  // Asset blob URL loader
  const getAssetBlobUrl = useCallback(async (assetId: string): Promise<string | null> => {
    const cached = blobUrlCacheRef.current.get(assetId);
    if (cached) return cached;
    const blob = await loadMediaBlob(assetId);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    blobUrlCacheRef.current.set(assetId, url);
    return url;
  }, []);

  const uploadAsset = useCallback(
    async (
      file: File,
      meta: { title?: string; caption?: string; productId?: string; categoryId?: string; tags?: string[] },
    ): Promise<MediaAsset> => {
      const prepared = await prepareUploadBlob(file);
      const id = createId('ast');
      await saveMediaBlob(id, prepared.blob);
      const url = URL.createObjectURL(prepared.blob);
      blobUrlCacheRef.current.set(id, url);

      const isImage = prepared.mimeType.startsWith('image/');
      const now = nowIso();
      const asset: MediaAsset = {
        id,
        kind: isImage ? 'image' : 'document',
        filename: file.name || `${id}.${isImage ? 'jpg' : 'bin'}`,
        mimeType: prepared.mimeType,
        sizeBytes: prepared.sizeBytes,
        title: meta.title?.trim() || file.name || 'Untitled file',
        caption: meta.caption?.trim() || '',
        productId: meta.productId || undefined,
        categoryId: meta.categoryId || undefined,
        tags: meta.tags || [],
        createdAt: now,
        updatedAt: now,
      };

      commitData((prev) => ({
        ...prev,
        assets: [asset, ...prev.assets],
        products: meta.productId
          ? prev.products.map((p) => (p.id === meta.productId ? { ...p, updatedAt: now } : p))
          : prev.products,
        timeline: appendTimeline(prev, {
          productId: meta.productId,
          categoryId: meta.categoryId,
          entityType: 'asset',
          entityId: asset.id,
          action: isImage ? 'Image Added' : 'Document Added',
          title: asset.title,
          detail: asset.caption || undefined,
        }),
      }));
      return asset;
    },
    [commitData],
  );

  const updateAsset = useCallback(
    (id: string, patch: Partial<MediaAsset>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        assets: prev.assets.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: now } : a)),
      }));
    },
    [commitData],
  );

  const deleteAsset = useCallback(
    async (id: string) => {
      const existingUrl = blobUrlCacheRef.current.get(id);
      if (existingUrl) {
        URL.revokeObjectURL(existingUrl);
        blobUrlCacheRef.current.delete(id);
      }
      await deleteMediaBlob(id);
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        assets: prev.assets.filter((a) => a.id !== id),
        entries: prev.entries.map((e) => ({
          ...e,
          linkedAssetIds: e.linkedAssetIds.filter((aid) => aid !== id),
        })),
        products: prev.products.map((p) => (p.coverAssetId === id ? { ...p, coverAssetId: undefined } : p)),
      }));
    },
    [commitData],
  );

  // Products & Stages
  const addProduct = useCallback(
    async (input: {
      name: string;
      description?: string;
      tags?: string[];
      targetCountries?: string[];
      researchStartDate?: string;
      status?: string;
      coverFile?: File | null;
      starterCategories?: string[];
    }): Promise<Product> => {
      let coverAssetId: string | undefined;
      const prodId = createId('prod');
      if (input.coverFile) {
        const uploaded = await uploadAsset(input.coverFile, {
          title: `${input.name} cover image`,
          productId: prodId,
        });
        coverAssetId = uploaded.id;
      }

      const now = nowIso();
      const product: Product = {
        id: prodId,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        coverAssetId,
        tags: input.tags || [],
        targetCountries: input.targetCountries || [],
        researchStartDate: input.researchStartDate || now.slice(0, 10),
        status: input.status?.trim() || 'Exploring',
        archived: false,
        pendingQuestions: '',
        nextPlannedAction: '',
        createdAt: now,
        updatedAt: now,
      };

      const explicitCats: ResearchCategory[] = (input.starterCategories || []).map((catName, idx) => ({
        id: createId('cat'),
        productId: prodId,
        name: catName,
        description: '',
        completionState: 'not_started',
        order: idx + 1,
        createdAt: now,
        updatedAt: now,
      }));

      commitData((prev) => ({
        ...prev,
        products: [product, ...prev.products],
        categories: [...prev.categories, ...explicitCats],
        timeline: appendTimeline(prev, {
          productId: prodId,
          entityType: 'product',
          entityId: prodId,
          action: 'Product Added',
          title: product.name,
          detail: product.description || undefined,
        }),
      }));

      return product;
    },
    [commitData, uploadAsset],
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<Product>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)),
      }));
    },
    [commitData],
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const now = nowIso();
      const assetIdsToDelete = dataRef.current.assets.filter((a) => a.productId === id).map((a) => a.id);
      for (const aid of assetIdsToDelete) {
        await deleteMediaBlob(aid);
      }

      commitData((prev) => {
        const dels: Record<string, string> = { ...prev.deletedIds, [id]: now };
        prev.stages.filter((s) => s.productId === id).forEach((s) => (dels[s.id] = now));
        prev.categories.filter((c) => c.productId === id).forEach((c) => (dels[c.id] = now));
        prev.entries.filter((e) => e.productId === id).forEach((e) => (dels[e.id] = now));
        prev.canvasNodes.filter((n) => n.productId === id).forEach((n) => (dels[n.id] = now));
        prev.canvasEdges.filter((e) => e.productId === id).forEach((e) => (dels[e.id] = now));
        (prev.canvasStrokes || []).filter((s) => s.productId === id).forEach((s) => (dels[s.id] = now));
        (prev.canvasArrows || []).filter((a) => a.productId === id).forEach((a) => (dels[a.id] = now));
        prev.resources.filter((r) => r.productId === id).forEach((r) => (dels[r.id] = now));
        prev.assets.filter((a) => a.productId === id).forEach((a) => (dels[a.id] = now));
        prev.contacts.filter((c) => c.productId === id).forEach((c) => (dels[c.id] = now));
        prev.financialScenarios.filter((f) => f.productId === id).forEach((f) => (dels[f.id] = now));
        prev.tasks.filter((t) => t.productId === id).forEach((t) => (dels[t.id] = now));

        return {
          ...prev,
          deletedIds: dels,
          products: prev.products.filter((p) => p.id !== id),
          stages: prev.stages.filter((s) => s.productId !== id),
          categories: prev.categories.filter((c) => c.productId !== id),
          entries: prev.entries.filter((e) => e.productId !== id),
          canvasNodes: prev.canvasNodes.filter((n) => n.productId !== id),
          canvasEdges: prev.canvasEdges.filter((e) => e.productId !== id),
          canvasStrokes: (prev.canvasStrokes || []).filter((s) => s.productId !== id),
          canvasArrows: (prev.canvasArrows || []).filter((a) => a.productId !== id),
          resources: prev.resources.filter((r) => r.productId !== id),
          assets: prev.assets.filter((a) => a.productId !== id),
          contacts: prev.contacts.filter((c) => c.productId !== id),
          financialScenarios: prev.financialScenarios.filter((f) => f.productId !== id),
          tasks: prev.tasks.filter((t) => t.productId !== id),
        };
      });
    },
    [commitData],
  );

  const addStage = useCallback(
    (productId: string, title: string): ResearchStage => {
      const now = nowIso();
      const order = dataRef.current.stages.filter((s) => s.productId === productId).length + 1;
      const stage: ResearchStage = {
        id: createId('stg'),
        productId,
        title: title.trim(),
        completed: false,
        order,
        createdAt: now,
        updatedAt: now,
      };
      commitData((prev) => ({
        ...prev,
        stages: [...prev.stages, stage],
        products: prev.products.map((p) => (p.id === productId ? { ...p, updatedAt: now } : p)),
      }));
      return stage;
    },
    [commitData],
  );

  const toggleStage = useCallback(
    (stageId: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        stages: prev.stages.map((s) =>
          s.id === stageId ? { ...s, completed: !s.completed, updatedAt: now } : s,
        ),
      }));
    },
    [commitData],
  );

  const deleteStage = useCallback(
    (stageId: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [stageId]: now },
        stages: prev.stages.filter((s) => s.id !== stageId),
      }));
    },
    [commitData],
  );

  // Categories
  const addCategory = useCallback(
    (productId: string, name: string, description = ''): ResearchCategory => {
      const now = nowIso();
      const order = dataRef.current.categories.filter((c) => c.productId === productId).length + 1;
      const cat: ResearchCategory = {
        id: createId('cat'),
        productId,
        name: name.trim(),
        description: description.trim(),
        completionState: 'not_started',
        order,
        createdAt: now,
        updatedAt: now,
      };
      commitData((prev) => ({
        ...prev,
        categories: [...prev.categories, cat],
        products: prev.products.map((p) => (p.id === productId ? { ...p, updatedAt: now } : p)),
        timeline: appendTimeline(prev, {
          productId,
          categoryId: cat.id,
          entityType: 'category',
          entityId: cat.id,
          action: 'Category Created',
          title: cat.name,
        }),
      }));
      return cat;
    },
    [commitData],
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<ResearchCategory>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c)),
      }));
    },
    [commitData],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        categories: prev.categories.filter((c) => c.id !== id),
        entries: prev.entries.map((e) => (e.categoryId === id ? { ...e, categoryId: undefined } : e)),
      }));
    },
    [commitData],
  );

  // Entries & Revisions
  const addEntry = useCallback(
    (input: Omit<ResearchEntry, 'id' | 'revisions' | 'createdAt' | 'updatedAt'>): ResearchEntry => {
      const now = nowIso();
      const entry: ResearchEntry = {
        ...input,
        id: createId('ent'),
        revisions: [
          {
            id: createId('rev'),
            savedAt: now,
            title: input.title,
            content: input.content,
            decisionRationale: input.decisionRationale,
            customFields: input.customFields,
            changeSummary: 'Initial version',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      commitData((prev) => ({
        ...prev,
        entries: [entry, ...prev.entries],
        products: input.productId
          ? prev.products.map((p) => (p.id === input.productId ? { ...p, updatedAt: now } : p))
          : prev.products,
        resumeState: input.productId
          ? {
              ...prev.resumeState,
              lastProductId: input.productId,
              lastCategoryId: input.categoryId || prev.resumeState.lastCategoryId,
              lastEntryId: entry.id,
              lastVisitedAt: now,
            }
          : prev.resumeState,
        timeline: appendTimeline(prev, {
          productId: input.productId,
          categoryId: input.categoryId,
          entityType: 'entry',
          entityId: entry.id,
          action:
            input.entryType === 'decision'
              ? 'Decision Logged'
              : input.entryType === 'question'
                ? 'Question Added'
                : 'Research Saved',
          title: entry.title,
          detail: entry.decisionRationale || entry.content.slice(0, 120),
        }),
      }));
      return entry;
    },
    [commitData],
  );

  const updateEntry = useCallback(
    (
      id: string,
      patch: Partial<ResearchEntry>,
      options?: { saveRevision?: boolean; changeSummary?: string },
    ) => {
      const now = nowIso();
      commitData((prev) => {
        let updatedTitle = '';
        let prodId: string | undefined;
        let catId: string | undefined;

        const entries = prev.entries.map((e) => {
          if (e.id !== id) return e;
          const nextEntry: ResearchEntry = {
            ...e,
            ...patch,
            updatedAt: now,
          };
          if (options?.saveRevision) {
            nextEntry.revisions = [
              ...e.revisions,
              {
                id: createId('rev'),
                savedAt: now,
                title: nextEntry.title,
                content: nextEntry.content,
                decisionRationale: nextEntry.decisionRationale,
                customFields: nextEntry.customFields,
                changeSummary: options.changeSummary || 'Saved snapshot',
              },
            ];
          }
          updatedTitle = nextEntry.title;
          prodId = nextEntry.productId;
          catId = nextEntry.categoryId;
          return nextEntry;
        });

        return {
          ...prev,
          entries,
          products: prodId
            ? prev.products.map((p) => (p.id === prodId ? { ...p, updatedAt: now } : p))
            : prev.products,
          resumeState: prodId
            ? {
                ...prev.resumeState,
                lastProductId: prodId,
                lastCategoryId: catId || prev.resumeState.lastCategoryId,
                lastEntryId: id,
                lastVisitedAt: now,
              }
            : prev.resumeState,
          timeline: options?.saveRevision
            ? appendTimeline(prev, {
                productId: prodId,
                categoryId: catId,
                entityType: 'revision',
                entityId: id,
                action: 'Snapshot Saved',
                title: updatedTitle,
                detail: options.changeSummary,
              })
            : prev.timeline,
        };
      });
    },
    [commitData],
  );

  const saveEntrySnapshot = useCallback(
    (id: string, changeSummary?: string) => {
      updateEntry(id, {}, { saveRevision: true, changeSummary: changeSummary || 'Manual revision snapshot' });
      notify('Revision snapshot saved for Old vs New comparison.', 'success');
    },
    [notify, updateEntry],
  );

  const deleteEntry = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        entries: prev.entries.filter((e) => e.id !== id),
      }));
    },
    [commitData],
  );

  // Canvas
  const addCanvasNode = useCallback(
    (node: Omit<CanvasNode, 'id' | 'updatedAt'>): CanvasNode => {
      const now = nowIso();
      const created: CanvasNode = { ...node, id: createId('cn'), updatedAt: now };
      commitData((prev) => ({
        ...prev,
        canvasNodes: [...prev.canvasNodes, created],
      }));
      return created;
    },
    [commitData],
  );

  const updateCanvasNode = useCallback(
    (id: string, patch: Partial<CanvasNode>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        canvasNodes: prev.canvasNodes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now } : n)),
      }));
    },
    [commitData],
  );

  const deleteCanvasNode = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => {
        const dels = { ...prev.deletedIds, [id]: now };
        prev.canvasEdges
          .filter((e) => e.fromNodeId === id || e.toNodeId === id)
          .forEach((e) => (dels[e.id] = now));
        return {
          ...prev,
          deletedIds: dels,
          canvasNodes: prev.canvasNodes.filter((n) => n.id !== id),
          canvasEdges: prev.canvasEdges.filter((e) => e.fromNodeId !== id && e.toNodeId !== id),
        };
      });
    },
    [commitData],
  );

  const addCanvasEdge = useCallback(
    (edge: Omit<CanvasEdge, 'id' | 'updatedAt'>): CanvasEdge => {
      const now = nowIso();
      const created: CanvasEdge = { ...edge, id: createId('ce'), updatedAt: now };
      commitData((prev) => ({
        ...prev,
        canvasEdges: [...prev.canvasEdges, created],
      }));
      return created;
    },
    [commitData],
  );

  const updateCanvasEdge = useCallback(
    (id: string, patch: Partial<CanvasEdge>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        canvasEdges: prev.canvasEdges.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e)),
      }));
    },
    [commitData],
  );

  const deleteCanvasEdge = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        canvasEdges: prev.canvasEdges.filter((e) => e.id !== id),
      }));
    },
    [commitData],
  );

  const addCanvasStroke = useCallback(
    (stroke: Omit<CanvasStroke, 'id' | 'updatedAt'>): CanvasStroke => {
      const now = nowIso();
      const created: CanvasStroke = { ...stroke, id: createId('cs'), updatedAt: now };
      commitData((prev) => ({
        ...prev,
        canvasStrokes: [...(prev.canvasStrokes || []), created],
      }));
      return created;
    },
    [commitData],
  );

  const deleteCanvasStroke = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        canvasStrokes: (prev.canvasStrokes || []).filter((s) => s.id !== id),
      }));
    },
    [commitData],
  );

  const clearCanvasStrokes = useCallback(
    (productId: string, categoryId?: string) => {
      const now = nowIso();
      commitData((prev) => {
        const dels = { ...prev.deletedIds };
        const remaining = (prev.canvasStrokes || []).filter((s) => {
          const match = s.productId === productId && (!categoryId || s.categoryId === categoryId);
          if (match) dels[s.id] = now;
          return !match;
        });
        return {
          ...prev,
          deletedIds: dels,
          canvasStrokes: remaining,
        };
      });
    },
    [commitData],
  );

  const addCanvasArrow = useCallback(
    (arrow: Omit<CanvasArrow, 'id' | 'updatedAt'>): CanvasArrow => {
      const now = nowIso();
      const created: CanvasArrow = { ...arrow, id: createId('ca'), updatedAt: now };
      commitData((prev) => ({
        ...prev,
        canvasArrows: [...(prev.canvasArrows || []), created],
      }));
      return created;
    },
    [commitData],
  );

  const updateCanvasArrow = useCallback(
    (id: string, patch: Partial<CanvasArrow>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        canvasArrows: (prev.canvasArrows || []).map((a) =>
          a.id === id ? { ...a, ...patch, updatedAt: now } : a,
        ),
      }));
    },
    [commitData],
  );

  const deleteCanvasArrow = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        canvasArrows: (prev.canvasArrows || []).filter((a) => a.id !== id),
      }));
    },
    [commitData],
  );

  // Resources
  const addResource = useCallback(
    (input: {
      title?: string;
      url: string;
      sourceType?: string;
      takeaway?: string;
      productId?: string;
      categoryId?: string;
      tags?: string[];
    }): SavedResource => {
      const now = nowIso();
      const cleanUrl = normalizeUrl(input.url);
      const domain = extractDomain(cleanUrl);
      const resource: SavedResource = {
        id: createId('res'),
        title: input.title?.trim() || domain || cleanUrl,
        url: cleanUrl,
        domain,
        sourceType: input.sourceType?.trim() || 'Website',
        takeaway: input.takeaway?.trim() || '',
        productId: input.productId || undefined,
        categoryId: input.categoryId || undefined,
        tags: input.tags || [],
        reviewed: false,
        createdAt: now,
        updatedAt: now,
      };
      commitData((prev) => ({
        ...prev,
        resources: [resource, ...prev.resources],
        products: input.productId
          ? prev.products.map((p) => (p.id === input.productId ? { ...p, updatedAt: now } : p))
          : prev.products,
        timeline: appendTimeline(prev, {
          productId: input.productId,
          categoryId: input.categoryId,
          entityType: 'resource',
          entityId: resource.id,
          action: 'Link Saved',
          title: resource.title,
          detail: resource.takeaway || resource.domain,
        }),
      }));
      return resource;
    },
    [commitData],
  );

  const updateResource = useCallback(
    (id: string, patch: Partial<SavedResource>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now } : r)),
      }));
    },
    [commitData],
  );

  const deleteResource = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        resources: prev.resources.filter((r) => r.id !== id),
      }));
    },
    [commitData],
  );

  // Contacts
  const addContact = useCallback(
    (input: Omit<TradeContact, 'id' | 'createdAt' | 'updatedAt'>): TradeContact => {
      const now = nowIso();
      const contact: TradeContact = { ...input, id: createId('cnt'), createdAt: now, updatedAt: now };
      commitData((prev) => ({
        ...prev,
        contacts: [contact, ...prev.contacts],
        timeline: appendTimeline(prev, {
          productId: input.productId,
          entityType: 'contact',
          entityId: contact.id,
          action: `${input.role === 'buyer' ? 'Buyer' : input.role === 'supplier' ? 'Supplier' : 'Contact'} Added`,
          title: contact.name,
          detail: contact.company || contact.country,
        }),
      }));
      return contact;
    },
    [commitData],
  );

  const updateContact = useCallback(
    (id: string, patch: Partial<TradeContact>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c)),
      }));
    },
    [commitData],
  );

  const deleteContact = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        contacts: prev.contacts.filter((c) => c.id !== id),
      }));
    },
    [commitData],
  );

  // Export Knowledge
  const addKnowledgeItem = useCallback(
    (input: Omit<ExportKnowledgeItem, 'id' | 'createdAt' | 'updatedAt'>): ExportKnowledgeItem => {
      const now = nowIso();
      const item: ExportKnowledgeItem = { ...input, id: createId('ek'), createdAt: now, updatedAt: now };
      commitData((prev) => ({
        ...prev,
        exportKnowledge: [item, ...prev.exportKnowledge],
        timeline: appendTimeline(prev, {
          entityType: 'knowledge',
          entityId: item.id,
          action: 'Export Knowledge Saved',
          title: item.title,
          detail: item.topic,
        }),
      }));
      return item;
    },
    [commitData],
  );

  const updateKnowledgeItem = useCallback(
    (id: string, patch: Partial<ExportKnowledgeItem>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        exportKnowledge: prev.exportKnowledge.map((k) =>
          k.id === id ? { ...k, ...patch, updatedAt: now } : k,
        ),
      }));
    },
    [commitData],
  );

  const deleteKnowledgeItem = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        exportKnowledge: prev.exportKnowledge.filter((k) => k.id !== id),
      }));
    },
    [commitData],
  );

  // Financials
  const addFinancialScenario = useCallback(
    (input: Omit<FinancialScenario, 'id' | 'createdAt' | 'updatedAt'>): FinancialScenario => {
      const now = nowIso();
      const item: FinancialScenario = { ...input, id: createId('fin'), createdAt: now, updatedAt: now };
      commitData((prev) => ({
        ...prev,
        financialScenarios: [item, ...prev.financialScenarios],
        timeline: appendTimeline(prev, {
          productId: input.productId,
          entityType: 'financial',
          entityId: item.id,
          action: 'Cost Scenario Saved',
          title: item.name,
          detail: `${item.incoterm} · ${item.currency}`,
        }),
      }));
      return item;
    },
    [commitData],
  );

  const updateFinancialScenario = useCallback(
    (id: string, patch: Partial<FinancialScenario>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        financialScenarios: prev.financialScenarios.map((f) =>
          f.id === id ? { ...f, ...patch, updatedAt: now } : f,
        ),
      }));
    },
    [commitData],
  );

  const deleteFinancialScenario = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        financialScenarios: prev.financialScenarios.filter((f) => f.id !== id),
      }));
    },
    [commitData],
  );

  // Tasks
  const addTask = useCallback(
    (input: Omit<ResearchTask, 'id' | 'createdAt' | 'updatedAt'>): ResearchTask => {
      const now = nowIso();
      const task: ResearchTask = { ...input, id: createId('tsk'), createdAt: now, updatedAt: now };
      commitData((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        timeline: appendTimeline(prev, {
          productId: input.productId,
          categoryId: input.categoryId,
          entityType: 'task',
          entityId: task.id,
          action: 'Task Created',
          title: task.title,
        }),
      }));
      return task;
    },
    [commitData],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<ResearchTask>) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now } : t)),
      }));
    },
    [commitData],
  );

  const deleteTask = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        deletedIds: { ...prev.deletedIds, [id]: now },
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
    },
    [commitData],
  );

  // Demo & Backup
  const loadDemoShowcase = useCallback(async () => {
    const { data: demo, sampleBlobs } = buildDemoShowcaseData(dataRef.current.settings);
    for (const item of sampleBlobs) {
      await saveMediaBlob(item.assetId, item.blob);
    }
    blobUrlCacheRef.current.clear();
    await saveWorkspaceToDb(demo);
    setData(demo);
    markDirty(true);
    notify('Loaded optional Cocopeat sample showcase.', 'success');
  }, [markDirty, notify]);

  const resetWorkspace = useCallback(async () => {
    blobUrlCacheRef.current.forEach((u) => URL.revokeObjectURL(u));
    blobUrlCacheRef.current.clear();
    await clearAllMediaBlobs();
    const fresh = createInitialWorkspaceData();
    fresh.settings.theme = dataRef.current.settings.theme;
    await saveWorkspaceToDb(fresh);
    setData(fresh);
    markDirty(true);
    navigate({ section: 'dashboard' });
    notify('Workspace reset cleanly. Only Cocopeat starter product kept.', 'info');
  }, [markDirty, navigate, notify]);

  const exportBackupJson = useCallback(() => {
    const payload = JSON.stringify(dataRef.current, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `golden-deer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Workspace backup downloaded.', 'success');
  }, [notify]);

  const importBackupJson = useCallback(
    async (jsonText: string) => {
      const parsed = JSON.parse(jsonText) as WorkspaceData;
      if (!parsed || !Array.isArray(parsed.products)) {
        throw new Error('Invalid Golden Deer Atlas backup file.');
      }
      await saveWorkspaceToDb(parsed);
      setData(parsed);
      markDirty(true);
      notify('Backup restored successfully.', 'success');
    },
    [markDirty, notify],
  );

  // GitHub Sync
  const saveGitHubConfig = useCallback((cfg: GitHubSyncConfig) => {
    setGithubConfig(cfg);
    try {
      localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, []);

  const testGitHub = useCallback(
    async (cfg?: GitHubSyncConfig) => {
      const target = cfg || githubConfig;
      const info = await testGitHubConnection(target);
      return `Connected to ${info.fullName} (${info.private ? 'Private' : 'Public'}, default branch: ${info.defaultBranch})`;
    },
    [githubConfig],
  );

  const uploadToGitHub = useCallback(async () => {
    if (!githubConfig.owner || !githubConfig.repo || !githubConfig.token) {
      throw new Error('Please set GitHub Username, Repository, and Token first.');
    }
    setSyncing(true);
    try {
      const current = dataRef.current;
      const blobs = await loadAllMediaBlobs(current.assets.map((a) => a.id));
      const res = await pushToGitHub(githubConfig, current, blobs, { mergeBeforePush: true });
      for (const [assetId, blob] of blobs.entries()) {
        await saveMediaBlob(assetId, blob);
      }
      await saveWorkspaceToDb(res.finalData);
      setData(res.finalData);
      markDirty(false);
      saveGitHubConfig({
        ...githubConfig,
        lastSyncedCommitSha: res.commitSha,
        lastSyncedAt: nowIso(),
      });
      notify(
        `Uploaded to GitHub! ${res.uploadedMediaCount > 0 ? `(${res.uploadedMediaCount} new files synced)` : 'All devices can now refresh.'}`,
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub upload failed';
      notify(msg, 'error');
      throw err;
    } finally {
      setSyncing(false);
    }
  }, [githubConfig, markDirty, notify, saveGitHubConfig]);

  const refreshFromGitHub = useCallback(
    async (mode: 'merge' | 'replace' = 'merge') => {
      if (!githubConfig.owner || !githubConfig.repo || !githubConfig.token) {
        throw new Error('Please set GitHub Username, Repository, and Token first.');
      }
      setSyncing(true);
      try {
        const current = dataRef.current;
        const existingMediaSet = new Set<string>();
        for (const a of current.assets) {
          const b = await loadMediaBlob(a.id);
          if (b) existingMediaSet.add(a.id);
        }

        const pull = await pullFromGitHub(githubConfig, existingMediaSet);
        if (!pull.found || !pull.remoteData) {
          notify('No Golden Deer Atlas sync file found on GitHub yet. Upload from one device first!', 'info');
          return;
        }

        for (const item of pull.downloadedMedia) {
          await saveMediaBlob(item.assetId, item.blob);
        }

        const nextData =
          mode === 'replace' ? pull.remoteData : mergeWorkspaceData(current, pull.remoteData);
        await saveWorkspaceToDb(nextData);
        setData(nextData);
        markDirty(false);
        saveGitHubConfig({
          ...githubConfig,
          lastSyncedCommitSha: pull.commitSha,
          lastSyncedAt: nowIso(),
        });
        notify(
          `Synced latest research from GitHub!${pull.downloadedMedia.length ? ` (${pull.downloadedMedia.length} media files downloaded)` : ''}`,
          'success',
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'GitHub refresh failed';
        notify(msg, 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [githubConfig, markDirty, notify, saveGitHubConfig],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      data,
      hydrated,
      route,
      navigate,
      openProduct,
      resumeResearch,
      toasts,
      notify,
      dismissToast,
      toggleTheme,
      updateSettings,
      addProduct,
      updateProduct,
      deleteProduct,
      addStage,
      toggleStage,
      deleteStage,
      addCategory,
      updateCategory,
      deleteCategory,
      addEntry,
      updateEntry,
      saveEntrySnapshot,
      deleteEntry,
      addCanvasNode,
      updateCanvasNode,
      deleteCanvasNode,
      addCanvasEdge,
      updateCanvasEdge,
      deleteCanvasEdge,
      addCanvasStroke,
      deleteCanvasStroke,
      clearCanvasStrokes,
      addCanvasArrow,
      updateCanvasArrow,
      deleteCanvasArrow,
      addResource,
      updateResource,
      deleteResource,
      uploadAsset,
      updateAsset,
      deleteAsset,
      getAssetBlobUrl,
      addContact,
      updateContact,
      deleteContact,
      addKnowledgeItem,
      updateKnowledgeItem,
      deleteKnowledgeItem,
      addFinancialScenario,
      updateFinancialScenario,
      deleteFinancialScenario,
      addTask,
      updateTask,
      deleteTask,
      loadDemoShowcase,
      resetWorkspace,
      exportBackupJson,
      importBackupJson,
      githubConfig,
      saveGitHubConfig,
      hasUnsyncedChanges,
      syncing,
      testGitHub,
      uploadToGitHub,
      refreshFromGitHub,
    }),
    [
      data,
      hydrated,
      route,
      navigate,
      openProduct,
      resumeResearch,
      toasts,
      notify,
      dismissToast,
      toggleTheme,
      updateSettings,
      addProduct,
      updateProduct,
      deleteProduct,
      addStage,
      toggleStage,
      deleteStage,
      addCategory,
      updateCategory,
      deleteCategory,
      addEntry,
      updateEntry,
      saveEntrySnapshot,
      deleteEntry,
      addCanvasNode,
      updateCanvasNode,
      deleteCanvasNode,
      addCanvasEdge,
      updateCanvasEdge,
      deleteCanvasEdge,
      addCanvasStroke,
      deleteCanvasStroke,
      clearCanvasStrokes,
      addCanvasArrow,
      updateCanvasArrow,
      deleteCanvasArrow,
      addResource,
      updateResource,
      deleteResource,
      uploadAsset,
      updateAsset,
      deleteAsset,
      getAssetBlobUrl,
      addContact,
      updateContact,
      deleteContact,
      addKnowledgeItem,
      updateKnowledgeItem,
      deleteKnowledgeItem,
      addFinancialScenario,
      updateFinancialScenario,
      deleteFinancialScenario,
      addTask,
      updateTask,
      deleteTask,
      loadDemoShowcase,
      resetWorkspace,
      exportBackupJson,
      importBackupJson,
      githubConfig,
      saveGitHubConfig,
      hasUnsyncedChanges,
      syncing,
      testGitHub,
      uploadToGitHub,
      refreshFromGitHub,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
