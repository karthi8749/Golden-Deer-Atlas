import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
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
  base64ToBlob,
  blobToBase64,
  checkStorageQuotaForBytes,
  clearAllMediaBlobs,
  createInitialWorkspaceData,
  deleteMediaBlob,
  deleteMediaBlobs,
  getExistingMediaBlobIds,
  loadAllMediaBlobs,
  loadMediaBlob,
  loadWorkspaceFromDb,
  normalizeWorkspaceData,
  prepareUploadBlob,
  pruneMediaBlobs,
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
const THEME_KEY = 'golden_deer_theme_v1';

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

function readInitialTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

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

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function parseHash(): RouteState {
  try {
    const rawFull = typeof window !== 'undefined' ? window.location.hash.replace(/^#\/?/, '') : '';
    if (!rawFull) return { section: 'dashboard', productTab: 'categories' };
    const [pathPart, queryPart] = rawFull.split('?');
    const parts = pathPart.split('/').filter(Boolean).map(safeDecode);
    const params = new URLSearchParams(queryPart || '');
    const queryEntry = params.get('entry') || undefined;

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
      const rawCat = parts[3] && parts[3] !== '_' ? parts[3] : undefined;
      const legacyEntry = parts[4] || undefined;
      return {
        section: 'product-workspace',
        productId: parts[1],
        productTab: tab,
        categoryId: rawCat,
        entryId: queryEntry || legacyEntry,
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
  } catch {
    return { section: 'dashboard', productTab: 'categories' };
  }
}

function buildHash(r: RouteState): string {
  if (r.section === 'product-workspace' && r.productId) {
    const segs = ['product', encodeURIComponent(r.productId), r.productTab || 'categories'];
    if (r.categoryId) segs.push(encodeURIComponent(r.categoryId));
    const base = `#/${segs.join('/')}`;
    return r.entryId ? `${base}?entry=${encodeURIComponent(r.entryId)}` : base;
  }
  return `#/${r.section}`;
}

interface CascadeDeleteTargets {
  productIds?: string[];
  stageIds?: string[];
  categoryIds?: string[];
  entryIds?: string[];
  nodeIds?: string[];
  edgeIds?: string[];
  strokeIds?: string[];
  arrowIds?: string[];
  resourceIds?: string[];
  assetIds?: string[];
  contactIds?: string[];
  knowledgeIds?: string[];
  financialIds?: string[];
  taskIds?: string[];
}

function applyCascadeDelete(
  prev: WorkspaceData,
  targets: CascadeDeleteTargets,
  now: string,
): { next: WorkspaceData; deletedAssetIds: string[] } {
  const delProducts = new Set(targets.productIds || []);
  const delStages = new Set(targets.stageIds || []);
  const delCategories = new Set(targets.categoryIds || []);
  const delEntries = new Set(targets.entryIds || []);
  const delNodes = new Set(targets.nodeIds || []);
  const delEdges = new Set(targets.edgeIds || []);
  const delStrokes = new Set(targets.strokeIds || []);
  const delArrows = new Set(targets.arrowIds || []);
  const delResources = new Set(targets.resourceIds || []);
  const delAssets = new Set(targets.assetIds || []);
  const delContacts = new Set(targets.contactIds || []);
  const delKnowledge = new Set(targets.knowledgeIds || []);
  const delFinancials = new Set(targets.financialIds || []);
  const delTasks = new Set(targets.taskIds || []);
  const bumpProductIds = new Set<string>();

  if (delProducts.size > 0) {
    prev.stages.forEach((s) => {
      if (delProducts.has(s.productId)) delStages.add(s.id);
    });
    prev.categories.forEach((c) => {
      if (delProducts.has(c.productId)) delCategories.add(c.id);
    });
    prev.entries.forEach((e) => {
      if (e.productId && delProducts.has(e.productId)) delEntries.add(e.id);
    });
    prev.canvasNodes.forEach((n) => {
      if (delProducts.has(n.productId)) delNodes.add(n.id);
    });
    prev.canvasEdges.forEach((e) => {
      if (delProducts.has(e.productId)) delEdges.add(e.id);
    });
    (prev.canvasStrokes || []).forEach((s) => {
      if (delProducts.has(s.productId)) delStrokes.add(s.id);
    });
    (prev.canvasArrows || []).forEach((a) => {
      if (delProducts.has(a.productId)) delArrows.add(a.id);
    });
    prev.resources.forEach((r) => {
      if (r.productId && delProducts.has(r.productId)) delResources.add(r.id);
    });
    prev.assets.forEach((a) => {
      if (a.productId && delProducts.has(a.productId)) delAssets.add(a.id);
    });
    prev.contacts.forEach((c) => {
      if (c.productId && delProducts.has(c.productId)) delContacts.add(c.id);
    });
    prev.financialScenarios.forEach((f) => {
      if (f.productId && delProducts.has(f.productId)) delFinancials.add(f.id);
    });
    prev.tasks.forEach((t) => {
      if (t.productId && delProducts.has(t.productId)) delTasks.add(t.id);
    });
  }

  if (delCategories.size > 0) {
    prev.categories.forEach((c) => {
      if (delCategories.has(c.id)) bumpProductIds.add(c.productId);
    });
    prev.canvasNodes.forEach((n) => {
      if (n.categoryId && delCategories.has(n.categoryId)) delNodes.add(n.id);
    });
    prev.canvasEdges.forEach((e) => {
      if (e.categoryId && delCategories.has(e.categoryId)) delEdges.add(e.id);
    });
    (prev.canvasStrokes || []).forEach((s) => {
      if (s.categoryId && delCategories.has(s.categoryId)) delStrokes.add(s.id);
    });
    (prev.canvasArrows || []).forEach((a) => {
      if (a.categoryId && delCategories.has(a.categoryId)) delArrows.add(a.id);
    });
  }

  if (delNodes.size > 0) {
    prev.canvasEdges.forEach((e) => {
      if (delNodes.has(e.fromNodeId) || delNodes.has(e.toNodeId)) delEdges.add(e.id);
    });
  }

  prev.stages.forEach((s) => {
    if (delStages.has(s.id)) bumpProductIds.add(s.productId);
  });
  prev.entries.forEach((e) => {
    if (delEntries.has(e.id) && e.productId) bumpProductIds.add(e.productId);
  });
  prev.resources.forEach((r) => {
    if (delResources.has(r.id) && r.productId) bumpProductIds.add(r.productId);
  });
  prev.assets.forEach((a) => {
    if (delAssets.has(a.id) && a.productId) bumpProductIds.add(a.productId);
  });
  prev.contacts.forEach((c) => {
    if (delContacts.has(c.id) && c.productId) bumpProductIds.add(c.productId);
  });
  prev.financialScenarios.forEach((f) => {
    if (delFinancials.has(f.id) && f.productId) bumpProductIds.add(f.productId);
  });
  prev.tasks.forEach((t) => {
    if (delTasks.has(t.id) && t.productId) bumpProductIds.add(t.productId);
  });

  const dels: Record<string, string> = { ...prev.deletedIds };
  const stampAll = (ids: Set<string>) => {
    ids.forEach((id) => {
      dels[id] = now;
    });
  };
  stampAll(delProducts);
  stampAll(delStages);
  stampAll(delCategories);
  stampAll(delEntries);
  stampAll(delNodes);
  stampAll(delEdges);
  stampAll(delStrokes);
  stampAll(delArrows);
  stampAll(delResources);
  stampAll(delAssets);
  stampAll(delContacts);
  stampAll(delKnowledge);
  stampAll(delFinancials);
  stampAll(delTasks);

  const allDeletedEntities = new Set<string>([
    ...delProducts,
    ...delStages,
    ...delCategories,
    ...delEntries,
    ...delNodes,
    ...delEdges,
    ...delStrokes,
    ...delArrows,
    ...delResources,
    ...delAssets,
    ...delContacts,
    ...delKnowledge,
    ...delFinancials,
    ...delTasks,
  ]);

  const products = prev.products
    .filter((p) => !delProducts.has(p.id))
    .map((p) => {
      const clearCover = Boolean(p.coverAssetId && delAssets.has(p.coverAssetId));
      const bump = clearCover || bumpProductIds.has(p.id);
      if (!clearCover && !bump) return p;
      return {
        ...p,
        ...(clearCover ? { coverAssetId: undefined } : {}),
        updatedAt: now,
      };
    });

  const entries = prev.entries
    .filter((e) => !delEntries.has(e.id))
    .map((e) => {
      const clearCat = Boolean(e.categoryId && delCategories.has(e.categoryId));
      const hasDelAsset = (e.linkedAssetIds || []).some((id) => delAssets.has(id));
      const hasDelRes = (e.linkedResourceIds || []).some((id) => delResources.has(id));
      if (!clearCat && !hasDelAsset && !hasDelRes) return e;
      return {
        ...e,
        ...(clearCat ? { categoryId: undefined } : {}),
        linkedAssetIds: hasDelAsset ? e.linkedAssetIds.filter((id) => !delAssets.has(id)) : e.linkedAssetIds,
        linkedResourceIds: hasDelRes
          ? e.linkedResourceIds.filter((id) => !delResources.has(id))
          : e.linkedResourceIds,
        updatedAt: now,
      };
    });

  const resources = prev.resources
    .filter((r) => !delResources.has(r.id))
    .map((r) =>
      r.categoryId && delCategories.has(r.categoryId) ? { ...r, categoryId: undefined, updatedAt: now } : r,
    );

  const assets = prev.assets
    .filter((a) => !delAssets.has(a.id))
    .map((a) =>
      a.categoryId && delCategories.has(a.categoryId) ? { ...a, categoryId: undefined, updatedAt: now } : a,
    );

  const contacts = prev.contacts
    .filter((c) => !delContacts.has(c.id))
    .map((c) => {
      const hasDelAsset = (c.linkedAssetIds || []).some((id) => delAssets.has(id));
      const hasDelRes = (c.linkedResourceIds || []).some((id) => delResources.has(id));
      if (!hasDelAsset && !hasDelRes) return c;
      return {
        ...c,
        linkedAssetIds: hasDelAsset ? c.linkedAssetIds.filter((id) => !delAssets.has(id)) : c.linkedAssetIds,
        linkedResourceIds: hasDelRes
          ? c.linkedResourceIds.filter((id) => !delResources.has(id))
          : c.linkedResourceIds,
        updatedAt: now,
      };
    });

  const exportKnowledge = prev.exportKnowledge
    .filter((k) => !delKnowledge.has(k.id))
    .map((k) => {
      const hasDelProd = (k.productIds || []).some((id) => delProducts.has(id));
      const hasDelAsset = (k.linkedAssetIds || []).some((id) => delAssets.has(id));
      const hasDelRes = (k.linkedResourceIds || []).some((id) => delResources.has(id));
      if (!hasDelProd && !hasDelAsset && !hasDelRes) return k;
      return {
        ...k,
        productIds: hasDelProd ? k.productIds.filter((id) => !delProducts.has(id)) : k.productIds,
        linkedAssetIds: hasDelAsset ? k.linkedAssetIds.filter((id) => !delAssets.has(id)) : k.linkedAssetIds,
        linkedResourceIds: hasDelRes
          ? k.linkedResourceIds.filter((id) => !delResources.has(id))
          : k.linkedResourceIds,
        updatedAt: now,
      };
    });

  const canvasNodes = prev.canvasNodes
    .filter((n) => !delNodes.has(n.id))
    .map((n) => {
      const clearEntry = Boolean(n.linkedEntryId && delEntries.has(n.linkedEntryId));
      const clearRes = Boolean(n.linkedResourceId && delResources.has(n.linkedResourceId));
      const clearAsset = Boolean(n.linkedAssetId && delAssets.has(n.linkedAssetId));
      const clearContact = Boolean(n.linkedContactId && delContacts.has(n.linkedContactId));
      if (!clearEntry && !clearRes && !clearAsset && !clearContact) return n;
      return {
        ...n,
        ...(clearEntry ? { linkedEntryId: undefined } : {}),
        ...(clearRes ? { linkedResourceId: undefined } : {}),
        ...(clearAsset ? { linkedAssetId: undefined } : {}),
        ...(clearContact ? { linkedContactId: undefined } : {}),
        updatedAt: now,
      };
    });

  const tasks = prev.tasks
    .filter((t) => !delTasks.has(t.id))
    .map((t) =>
      t.categoryId && delCategories.has(t.categoryId) ? { ...t, categoryId: undefined, updatedAt: now } : t,
    );

  const timeline = prev.timeline
    .filter(
      (ev) =>
        (!ev.productId || !delProducts.has(ev.productId)) && !allDeletedEntities.has(ev.entityId),
    )
    .map((ev) => (ev.categoryId && delCategories.has(ev.categoryId) ? { ...ev, categoryId: undefined } : ev));

  const nextResume = { ...prev.resumeState };
  if (nextResume.lastProductId && delProducts.has(nextResume.lastProductId)) {
    nextResume.lastProductId = undefined;
    nextResume.lastCategoryId = undefined;
    nextResume.lastEntryId = undefined;
  } else {
    if (nextResume.lastCategoryId && delCategories.has(nextResume.lastCategoryId)) {
      nextResume.lastCategoryId = undefined;
      nextResume.lastEntryId = undefined;
    }
    if (nextResume.lastEntryId && delEntries.has(nextResume.lastEntryId)) {
      nextResume.lastEntryId = undefined;
    }
  }

  return {
    deletedAssetIds: Array.from(delAssets),
    next: {
      ...prev,
      deletedIds: dels,
      products,
      stages: prev.stages.filter((s) => !delStages.has(s.id)),
      categories: prev.categories.filter((c) => !delCategories.has(c.id)),
      entries,
      canvasNodes,
      canvasEdges: prev.canvasEdges.filter((e) => !delEdges.has(e.id)),
      canvasStrokes: (prev.canvasStrokes || []).filter((s) => !delStrokes.has(s.id)),
      canvasArrows: (prev.canvasArrows || []).filter((a) => !delArrows.has(a.id)),
      resources,
      assets,
      contacts,
      exportKnowledge,
      financialScenarios: prev.financialScenarios.filter((f) => !delFinancials.has(f.id)),
      tasks,
      timeline,
      resumeState: nextResume,
    },
  };
}

function collectAllEntityIds(d: WorkspaceData): string[] {
  return [
    ...d.products.map((x) => x.id),
    ...d.stages.map((x) => x.id),
    ...d.categories.map((x) => x.id),
    ...d.entries.map((x) => x.id),
    ...d.canvasNodes.map((x) => x.id),
    ...d.canvasEdges.map((x) => x.id),
    ...(d.canvasStrokes || []).map((x) => x.id),
    ...(d.canvasArrows || []).map((x) => x.id),
    ...d.resources.map((x) => x.id),
    ...d.assets.map((x) => x.id),
    ...d.contacts.map((x) => x.id),
    ...d.exportKnowledge.map((x) => x.id),
    ...d.financialScenarios.map((x) => x.id),
    ...d.tasks.map((x) => x.id),
    ...d.timeline.map((x) => x.id),
  ];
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
  restoreCanvasSnapshot: (
    productId: string,
    categoryId: string | undefined,
    snapshot: {
      nodes: CanvasNode[];
      edges: CanvasEdge[];
      strokes: CanvasStroke[];
      arrows: CanvasArrow[];
    },
  ) => void;

  // Saved Resources
  addResource: (input: {
    title?: string;
    url: string;
    sourceType?: string;
    takeaway?: string;
    summary?: string;
    sourceDate?: string;
    staleAfterDays?: number;
    productId?: string;
    categoryId?: string;
    tags?: string[];
  }) => SavedResource;
  updateResource: (id: string, patch: Partial<SavedResource>) => void;
  deleteResource: (id: string) => void;

  // Research Intelligence (Conflicts, Staleness & Auto-Clipping)
  dismissConflict: (conflictId: string) => void;
  resetDismissedConflicts: () => void;
  resolveConflictKeepNew: (olderEntryId: string, newerEntryId: string, label: string) => void;
  markEntryVerified: (id: string) => void;
  markResourceVerified: (id: string) => void;
  markCanvasNodeVerified: (id: string) => void;
  dropResearchClippingToCanvas: (payload: {
    productId: string;
    categoryId?: string;
    url: string;
    title: string;
    summary: string;
    sourceDate: string;
    tags: string[];
    customFields: ResearchEntry['customFields'];
    cards: Array<{
      type: 'finding' | 'question' | 'box' | 'decision';
      title: string;
      body: string;
      claimKey?: string;
    }>;
    edges: Array<{
      targetNodeId: string;
      label: string;
    }>;
  }) => { resource: SavedResource; entry: ResearchEntry; createdNodeCount: number };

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
  exportBackupJson: () => Promise<void>;
  importBackupJson: (jsonText: string) => Promise<void>;

  // GitHub Two-Way Sync
  githubConfig: GitHubSyncConfig;
  saveGitHubConfig: (cfg: GitHubSyncConfig) => void;
  disconnectGitHub: () => void;
  hasUnsyncedChanges: boolean;
  syncing: boolean;
  testGitHub: (cfg?: GitHubSyncConfig) => Promise<string>;
  uploadToGitHub: () => Promise<void>;
  refreshFromGitHub: (mode?: 'merge' | 'replace') => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<WorkspaceData>(() => {
    const initial = createInitialWorkspaceData();
    return {
      ...initial,
      settings: {
        ...initial.settings,
        theme: readInitialTheme(),
      },
    };
  });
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
  const pendingBlobUrlRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const dataRef = useRef<WorkspaceData>(data);
  dataRef.current = data;

  const githubConfigRef = useRef<GitHubSyncConfig>(githubConfig);
  githubConfigRef.current = githubConfig;

  const hasUnsyncedChangesRef = useRef<boolean>(hasUnsyncedChanges);
  hasUnsyncedChangesRef.current = hasUnsyncedChanges;

  const syncLockRef = useRef(false);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const dbBlockedOrCorruptRef = useRef(false);
  const lastQuotaToastAtRef = useRef(0);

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

  const revokeAllBlobUrls = useCallback(() => {
    blobUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlCacheRef.current.clear();
    pendingBlobUrlRef.current.clear();
  }, []);

  const revokeBlobUrlsForIds = useCallback((ids: string[]) => {
    for (const id of ids) {
      const existing = blobUrlCacheRef.current.get(id);
      if (existing) {
        URL.revokeObjectURL(existing);
        blobUrlCacheRef.current.delete(id);
      }
      pendingBlobUrlRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeAllBlobUrls();
    };
  }, [revokeAllBlobUrls]);

  const enqueueSave = useCallback(
    (snapshot: WorkspaceData): Promise<void> => {
      if (dbBlockedOrCorruptRef.current) {
        return Promise.resolve();
      }
      writeQueueRef.current = writeQueueRef.current
        .catch(() => {})
        .then(() => saveWorkspaceToDb(snapshot))
        .catch((err) => {
          const isQuota = err instanceof DOMException && err.name === 'QuotaExceededError';
          const nowMs = Date.now();
          if (nowMs - lastQuotaToastAtRef.current > 3500) {
            lastQuotaToastAtRef.current = nowMs;
            const msg = isQuota
              ? 'Browser storage is full (QuotaExceededError). Export a backup or delete large unused files.'
              : err instanceof Error
                ? `Failed to save changes locally: ${err.message}`
                : 'Failed to save changes to local database.';
            notify(msg, 'error');
          }
          throw err;
        });
      return writeQueueRef.current;
    },
    [notify],
  );

  // Load workspace from IndexedDB on boot
  useEffect(() => {
    let active = true;
    loadWorkspaceFromDb()
      .then((loaded) => {
        if (!active) return;
        dbBlockedOrCorruptRef.current = false;
        dataRef.current = loaded;
        setData(loaded);
        setHydrated(true);
      })
      .catch((err) => {
        if (!active) return;
        dbBlockedOrCorruptRef.current = true;
        const msg = err instanceof Error ? err.message : 'Unable to open local workspace database.';
        notify(`${msg} Local auto-save paused to protect existing data.`, 'error');
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  // Apply theme attribute to document root & cache for zero-flash splash
  useEffect(() => {
    if (!hydrated) return;
    const theme = data.settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [hydrated, data.settings.theme]);

  // Sync window.location.hash whenever route changes (strictly outside state updaters)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash && route.section === 'dashboard') return;
    const targetHash = buildHash(route);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, [route]);

  // Listen to browser hash back/forward navigation
  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const markDirty = useCallback((dirty = true) => {
    hasUnsyncedChangesRef.current = dirty;
    setHasUnsyncedChanges(dirty);
    try {
      localStorage.setItem(UNSYNCED_KEY, dirty ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, []);

  const commitData = useCallback(
    (
      updater: (prev: WorkspaceData) => WorkspaceData,
      options?: { markUnsynced?: boolean; bumpUpdatedAt?: boolean },
    ) => {
      const base = dataRef.current;
      const next = updater(base);
      const stamped: WorkspaceData =
        options?.bumpUpdatedAt === false
          ? next
          : {
              ...next,
              updatedAt: nowIso(),
            };
      dataRef.current = stamped;
      setData(stamped);
      enqueueSave(stamped).catch(() => {});
      if (options?.markUnsynced !== false) {
        markDirty(true);
      }
      return stamped;
    },
    [enqueueSave, markDirty],
  );

  const runViewTransition = useCallback((update: () => void) => {
    if (typeof document === 'undefined') {
      update();
      return;
    }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || prefersReduced) {
      update();
      return;
    }
    doc.startViewTransition(() => {
      flushSync(update);
    });
  }, []);

  const navigate = useCallback(
    (next: Partial<RouteState> & { section?: NavSection }) => {
      runViewTransition(() => {
        setRoute((prev) => {
          const nextSection = next.section ?? prev.section;
          return {
            section: nextSection,
            productId:
              next.productId !== undefined
                ? next.productId
                : nextSection === 'product-workspace'
                  ? prev.productId
                  : undefined,
            productTab: next.productTab ?? prev.productTab ?? 'categories',
            categoryId: next.categoryId,
            entryId: next.entryId,
          };
        });
      });
    },
    [runViewTransition],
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
      runViewTransition(() => {
        setRoute(nextRoute);
      });

      commitData(
        (prev) => ({
          ...prev,
          resumeState: {
            lastProductId: productId,
            lastTab: tab,
            lastCategoryId: categoryId,
            lastEntryId: entryId || undefined,
            lastVisitedAt: nowIso(),
          },
        }),
        { markUnsynced: false, bumpUpdatedAt: false },
      );
    },
    [commitData, runViewTransition],
  );

  const resumeResearch = useCallback(() => {
    const snap = dataRef.current;
    const r = snap.resumeState;
    const targetProduct =
      snap.products.find((p) => p.id === r.lastProductId && !p.archived) ||
      snap.products.find((p) => !p.archived);
    if (!targetProduct) {
      navigate({ section: 'products' });
      return;
    }
    const validCat =
      r.lastCategoryId &&
      snap.categories.some((c) => c.id === r.lastCategoryId && c.productId === targetProduct.id)
        ? r.lastCategoryId
        : undefined;
    const validEntry =
      r.lastEntryId &&
      snap.entries.some(
        (e) =>
          e.id === r.lastEntryId &&
          e.productId === targetProduct.id &&
          (!validCat || e.categoryId === validCat),
      )
        ? r.lastEntryId
        : undefined;
    openProduct(targetProduct.id, r.lastTab || 'categories', validCat, validEntry);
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
      const uiOnlyKeys = new Set(['theme', 'sidebarCollapsed', 'demoBannerDismissed']);
      const patchKeys = Object.keys(patch);
      const isUiOnly = patchKeys.length > 0 && patchKeys.every((k) => uiOnlyKeys.has(k));
      commitData(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, ...patch },
        }),
        { markUnsynced: !isUiOnly },
      );
    },
    [commitData],
  );

  // Asset blob URL loader (with in-flight promise deduplication)
  const getAssetBlobUrl = useCallback(async (assetId: string): Promise<string | null> => {
    const cached = blobUrlCacheRef.current.get(assetId);
    if (cached) return cached;
    const inFlight = pendingBlobUrlRef.current.get(assetId);
    if (inFlight) return inFlight;

    const promise = (async () => {
      try {
        const blob = await loadMediaBlob(assetId);
        if (!blob) return null;
        const alreadyCached = blobUrlCacheRef.current.get(assetId);
        if (alreadyCached) return alreadyCached;
        const url = URL.createObjectURL(blob);
        blobUrlCacheRef.current.set(assetId, url);
        return url;
      } catch {
        return null;
      } finally {
        pendingBlobUrlRef.current.delete(assetId);
      }
    })();

    pendingBlobUrlRef.current.set(assetId, promise);
    return promise;
  }, []);

  const dismissConflict = useCallback(
    (conflictId: string) => {
      commitData((prev) => {
        const existing = prev.dismissedConflictKeys || [];
        if (existing.includes(conflictId)) return prev;
        return { ...prev, dismissedConflictKeys: [...existing, conflictId] };
      });
      notify('Kept both notes with context (conflict muted).', 'info');
    },
    [commitData, notify],
  );

  const resetDismissedConflicts = useCallback(() => {
    commitData((prev) => ({ ...prev, dismissedConflictKeys: [] }));
    notify('Muted conflicts restored.', 'info');
  }, [commitData, notify]);

  const resolveConflictKeepNew = useCallback(
    (olderEntryId: string, newerEntryId: string, label: string) => {
      const now = nowIso();
      commitData((prev) => {
        const older = prev.entries.find((e) => e.id === olderEntryId);
        const newer = prev.entries.find((e) => e.id === newerEntryId);
        if (!older || !newer) return prev;
        const snapshot = {
          id: createId('rev'),
          savedAt: now,
          title: older.title,
          content: older.content,
          decisionRationale: older.decisionRationale,
          customFields: older.customFields,
          changeSummary: `Archived after conflict on ${label} — superseded by "${newer.title}"`,
        };
        return {
          ...prev,
          entries: prev.entries.map((e) =>
            e.id === olderEntryId
              ? {
                  ...e,
                  archivedByConflict: true,
                  archivedReason: `Superseded by "${newer.title}" (${label})`,
                  revisions: [...(e.revisions || []), snapshot],
                  updatedAt: now,
                }
              : e,
          ),
          timeline: appendTimeline(prev, {
            productId: older.productId,
            categoryId: older.categoryId,
            entityType: 'entry',
            entityId: older.id,
            action: 'resolved_conflict',
            title: `Resolved conflict on ${label}`,
            detail: `Archived "${older.title}" and kept "${newer.title}"`,
          }),
        };
      });
      notify(`Kept newer "${label}" value & archived older note.`, 'success');
    },
    [commitData, notify],
  );

  const markEntryVerified = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === id ? { ...e, lastVerifiedAt: now, updatedAt: now } : e,
        ),
      }));
      notify('Note marked as freshly verified.', 'success');
    },
    [commitData, notify],
  );

  const markResourceVerified = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === id ? { ...r, lastVerifiedAt: now, reviewed: true, updatedAt: now } : r,
        ),
      }));
      notify('Source link marked as verified.', 'success');
    },
    [commitData, notify],
  );

  const markCanvasNodeVerified = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => {
        const target = prev.canvasNodes.find((n) => n.id === id);
        if (!target) return prev;
        return {
          ...prev,
          canvasNodes: prev.canvasNodes.map((n) =>
            n.id === id ? { ...n, lastVerifiedAt: now, updatedAt: now } : n,
          ),
          entries: target.linkedEntryId
            ? prev.entries.map((e) =>
                e.id === target.linkedEntryId ? { ...e, lastVerifiedAt: now, updatedAt: now } : e,
              )
            : prev.entries,
          resources: target.linkedResourceId
            ? prev.resources.map((r) =>
                r.id === target.linkedResourceId ? { ...r, lastVerifiedAt: now, reviewed: true, updatedAt: now } : r,
              )
            : prev.resources,
        };
      });
      notify('Card marked as verified.', 'success');
    },
    [commitData, notify],
  );

  const dropResearchClippingToCanvas = useCallback(
    (payload: {
      productId: string;
      categoryId?: string;
      url: string;
      title: string;
      summary: string;
      sourceDate: string;
      tags: string[];
      customFields: ResearchEntry['customFields'];
      cards: Array<{
        type: 'finding' | 'question' | 'box' | 'decision';
        title: string;
        body: string;
        claimKey?: string;
      }>;
      edges: Array<{
        targetNodeId: string;
        label: string;
      }>;
    }) => {
      const now = nowIso();
      const cleanUrl = payload.url.trim() ? normalizeUrl(payload.url.trim()) : '';
      const domain = cleanUrl ? extractDomain(cleanUrl) : 'clipboard';

      const resource: SavedResource = {
        id: createId('res'),
        title: payload.title.trim() || 'Research Clipping',
        url: cleanUrl,
        domain,
        sourceType: cleanUrl ? 'Web Clipping' : 'Research Clipping',
        takeaway: payload.summary.trim(),
        summary: payload.summary.trim(),
        sourceDate: payload.sourceDate,
        lastVerifiedAt: now,
        productId: payload.productId,
        categoryId: payload.categoryId,
        tags: payload.tags,
        reviewed: true,
        createdAt: now,
        updatedAt: now,
      };

      const entryBody = [
        payload.summary.trim(),
        ...payload.cards.map((c) => `\n**${c.title}**\n${c.body}`),
      ]
        .filter(Boolean)
        .join('\n');

      const entry: ResearchEntry = {
        id: createId('ent'),
        productId: payload.productId,
        categoryId: payload.categoryId,
        title: payload.title.trim() || 'Research Clipping',
        entryType: 'finding',
        content: entryBody,
        customFields: payload.customFields,
        tags: payload.tags,
        linkedResourceIds: [resource.id],
        linkedAssetIds: [],
        revisions: [],
        sourceDate: payload.sourceDate,
        lastVerifiedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      let createdNodeCount = 0;

      commitData((prev) => {
        const existingNodes = prev.canvasNodes.filter(
          (n) => n.productId === payload.productId && (!payload.categoryId || n.categoryId === payload.categoryId),
        );
        const maxY = existingNodes.reduce((acc, n) => Math.max(acc, n.y), -180);
        const baseX = 40;
        const baseY = maxY + 210;

        const sourceNode: CanvasNode = {
          id: createId('node'),
          productId: payload.productId,
          categoryId: payload.categoryId,
          type: 'link',
          title: resource.title,
          body: resource.summary || (cleanUrl ? cleanUrl : 'Web clipping source'),
          x: baseX,
          y: baseY,
          linkedResourceId: resource.id,
          linkedEntryId: entry.id,
          customFields: payload.customFields,
          sourceDate: payload.sourceDate,
          lastVerifiedAt: now,
          updatedAt: now,
        };

        const newNodes: CanvasNode[] = [sourceNode];
        const newEdges: CanvasEdge[] = [];

        payload.cards.forEach((card, idx) => {
          const cn: CanvasNode = {
            id: createId('node'),
            productId: payload.productId,
            categoryId: payload.categoryId,
            type: card.type === 'finding' ? 'box' : card.type,
            title: card.title,
            body: card.body,
            x: baseX + 290 * ((idx % 3) + 1),
            y: baseY + Math.floor(idx / 3) * 180,
            linkedResourceId: resource.id,
            linkedEntryId: entry.id,
            customFields: idx === 0 ? payload.customFields : [],
            sourceDate: payload.sourceDate,
            lastVerifiedAt: now,
            ...(card.claimKey ? { claimKey: card.claimKey } : {}),
            updatedAt: now,
          };
          newNodes.push(cn);
          newEdges.push({
            id: createId('edge'),
            productId: payload.productId,
            categoryId: payload.categoryId,
            fromNodeId: sourceNode.id,
            toNodeId: cn.id,
            label: card.type === 'question' ? 'raises question' : 'source',
            style: card.type === 'question' ? 'dashed' : 'solid',
            updatedAt: now,
          });
        });

        for (const se of payload.edges) {
          const anchor = newNodes[1] || sourceNode;
          newEdges.push({
            id: createId('edge'),
            productId: payload.productId,
            categoryId: payload.categoryId,
            fromNodeId: anchor.id,
            toNodeId: se.targetNodeId,
            label: se.label,
            style: se.label === 'contradicts' ? 'dashed' : 'solid',
            updatedAt: now,
          });
        }

        createdNodeCount = newNodes.length;

        return {
          ...prev,
          resources: [resource, ...prev.resources],
          entries: [entry, ...prev.entries],
          canvasNodes: [...prev.canvasNodes, ...newNodes],
          canvasEdges: [...prev.canvasEdges, ...newEdges],
          products: prev.products.map((p) =>
            p.id === payload.productId ? { ...p, updatedAt: now } : p,
          ),
          timeline: appendTimeline(prev, {
            productId: payload.productId,
            categoryId: payload.categoryId,
            entityType: 'resource',
            entityId: resource.id,
            action: 'clipped_to_canvas',
            title: `Clipped "${resource.title}" to Canvas`,
            detail: `${newNodes.length} linked cards & ${newEdges.length} connections created`,
          }),
        };
      });

      notify(`Dropped "${resource.title}" as linked cards onto Visual Canvas!`, 'success');
      return { resource, entry, createdNodeCount };
    },
    [commitData, notify],
  );

  const uploadAsset = useCallback(
    async (
      file: File,
      meta: { title?: string; caption?: string; productId?: string; categoryId?: string; tags?: string[] },
    ): Promise<MediaAsset> => {
      try {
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
          filename: prepared.filename || file.name || `${id}.${isImage ? 'jpg' : 'bin'}`,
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
      } catch (err) {
        const isQuota = err instanceof DOMException && err.name === 'QuotaExceededError';
        const msg = isQuota
          ? 'Browser storage is full (QuotaExceededError). Cannot store this file.'
          : err instanceof Error
            ? err.message
            : 'Failed to upload file.';
        notify(msg, 'error');
        throw err;
      }
    },
    [commitData, notify],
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
      revokeBlobUrlsForIds([id]);
      await deleteMediaBlob(id).catch((err) => {
        notify(err instanceof Error ? err.message : 'Could not delete local media file.', 'error');
      });
      const now = nowIso();
      commitData((prev) => applyCascadeDelete(prev, { assetIds: [id] }, now).next);
    },
    [commitData, notify, revokeBlobUrlsForIds],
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
      revokeBlobUrlsForIds(assetIdsToDelete);
      if (assetIdsToDelete.length > 0) {
        await deleteMediaBlobs(assetIdsToDelete).catch((err) => {
          notify(err instanceof Error ? err.message : 'Failed to clean product media files.', 'error');
        });
      }
      commitData((prev) => applyCascadeDelete(prev, { productIds: [id] }, now).next);
    },
    [commitData, notify, revokeBlobUrlsForIds],
  );

  const addStage = useCallback(
    (productId: string, title: string): ResearchStage => {
      const now = nowIso();
      let created!: ResearchStage;
      commitData((prev) => {
        const maxOrder = prev.stages
          .filter((s) => s.productId === productId)
          .reduce((max, s) => Math.max(max, s.order || 0), 0);
        created = {
          id: createId('stg'),
          productId,
          title: title.trim(),
          completed: false,
          order: maxOrder + 1,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          stages: [...prev.stages, created],
          products: prev.products.map((p) => (p.id === productId ? { ...p, updatedAt: now } : p)),
        };
      });
      return created;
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
      commitData((prev) => applyCascadeDelete(prev, { stageIds: [stageId] }, now).next);
    },
    [commitData],
  );

  // Categories
  const addCategory = useCallback(
    (productId: string, name: string, description = ''): ResearchCategory => {
      const now = nowIso();
      let created!: ResearchCategory;
      commitData((prev) => {
        const maxOrder = prev.categories
          .filter((c) => c.productId === productId)
          .reduce((max, c) => Math.max(max, c.order || 0), 0);
        created = {
          id: createId('cat'),
          productId,
          name: name.trim(),
          description: description.trim(),
          completionState: 'not_started',
          order: maxOrder + 1,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          categories: [...prev.categories, created],
          products: prev.products.map((p) => (p.id === productId ? { ...p, updatedAt: now } : p)),
          timeline: appendTimeline(prev, {
            productId,
            categoryId: created.id,
            entityType: 'category',
            entityId: created.id,
            action: 'Category Created',
            title: created.name,
          }),
        };
      });
      return created;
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
      commitData((prev) => applyCascadeDelete(prev, { categoryIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { entryIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { nodeIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { edgeIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { strokeIds: [id] }, now).next);
    },
    [commitData],
  );

  const clearCanvasStrokes = useCallback(
    (productId: string, categoryId?: string) => {
      const now = nowIso();
      commitData((prev) => {
        const strokeIds = (prev.canvasStrokes || [])
          .filter((s) => s.productId === productId && (categoryId ? s.categoryId === categoryId : !s.categoryId))
          .map((s) => s.id);
        if (strokeIds.length === 0) return prev;
        return applyCascadeDelete(prev, { strokeIds }, now).next;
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
      commitData((prev) => applyCascadeDelete(prev, { arrowIds: [id] }, now).next);
    },
    [commitData],
  );

  const restoreCanvasSnapshot = useCallback(
    (
      productId: string,
      categoryId: string | undefined,
      snapshot: {
        nodes: CanvasNode[];
        edges: CanvasEdge[];
        strokes: CanvasStroke[];
        arrows: CanvasArrow[];
      },
    ) => {
      const matchesScope = (item: { productId: string; categoryId?: string }) =>
        item.productId === productId && (!categoryId || item.categoryId === categoryId);
      commitData((prev) => ({
        ...prev,
        canvasNodes: [...prev.canvasNodes.filter((n) => !matchesScope(n)), ...snapshot.nodes],
        canvasEdges: [...prev.canvasEdges.filter((e) => !matchesScope(e)), ...snapshot.edges],
        canvasStrokes: [...(prev.canvasStrokes || []).filter((s) => !matchesScope(s)), ...snapshot.strokes],
        canvasArrows: [...(prev.canvasArrows || []).filter((a) => !matchesScope(a)), ...snapshot.arrows],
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
      summary?: string;
      sourceDate?: string;
      staleAfterDays?: number;
      productId?: string;
      categoryId?: string;
      tags?: string[];
    }): SavedResource => {
      const now = nowIso();
      const rawUrl = (input.url || '').trim();
      const cleanUrl = rawUrl ? normalizeUrl(rawUrl) : '';
      if (rawUrl && !cleanUrl) {
        notify('Ignored unsafe or invalid URL. Only http:// and https:// links are allowed.', 'error');
      }
      const domain = cleanUrl ? extractDomain(cleanUrl) : '';
      const resource: SavedResource = {
        id: createId('res'),
        title: input.title?.trim() || domain || 'Untitled link',
        url: cleanUrl,
        domain,
        sourceType: input.sourceType?.trim() || 'Website',
        takeaway: input.takeaway?.trim() || '',
        ...(input.summary?.trim() ? { summary: input.summary.trim() } : {}),
        ...(input.sourceDate ? { sourceDate: input.sourceDate } : {}),
        ...(input.staleAfterDays ? { staleAfterDays: input.staleAfterDays } : {}),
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
    [commitData, notify],
  );

  const updateResource = useCallback(
    (id: string, patch: Partial<SavedResource>) => {
      const now = nowIso();
      const nextPatch: Partial<SavedResource> = { ...patch };
      if (patch.url !== undefined) {
        const rawUrl = patch.url.trim();
        const cleanUrl = rawUrl ? normalizeUrl(rawUrl) : '';
        if (rawUrl && !cleanUrl) {
          notify('Only valid http:// or https:// URLs are allowed.', 'error');
        }
        nextPatch.url = cleanUrl;
        nextPatch.domain = cleanUrl ? extractDomain(cleanUrl) : '';
      }
      commitData((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => (r.id === id ? { ...r, ...nextPatch, updatedAt: now } : r)),
      }));
    },
    [commitData, notify],
  );

  const deleteResource = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => applyCascadeDelete(prev, { resourceIds: [id] }, now).next);
    },
    [commitData],
  );

  // Contacts
  const addContact = useCallback(
    (input: Omit<TradeContact, 'id' | 'createdAt' | 'updatedAt'>): TradeContact => {
      const now = nowIso();
      const rawSite = (input.website || '').trim();
      const cleanWebsite = rawSite ? normalizeUrl(rawSite) : '';
      if (rawSite && !cleanWebsite) {
        notify('Ignored invalid website URL. Only http:// or https:// URLs are allowed.', 'error');
      }
      const contact: TradeContact = {
        ...input,
        website: cleanWebsite || undefined,
        id: createId('cnt'),
        createdAt: now,
        updatedAt: now,
      };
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
    [commitData, notify],
  );

  const updateContact = useCallback(
    (id: string, patch: Partial<TradeContact>) => {
      const now = nowIso();
      const nextPatch: Partial<TradeContact> = { ...patch };
      if (patch.website !== undefined) {
        const rawSite = patch.website.trim();
        const cleanWebsite = rawSite ? normalizeUrl(rawSite) : '';
        if (rawSite && !cleanWebsite) {
          notify('Only valid http:// or https:// website URLs are allowed.', 'error');
        }
        nextPatch.website = cleanWebsite || undefined;
      }
      commitData((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...nextPatch, updatedAt: now } : c)),
      }));
    },
    [commitData, notify],
  );

  const deleteContact = useCallback(
    (id: string) => {
      const now = nowIso();
      commitData((prev) => applyCascadeDelete(prev, { contactIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { knowledgeIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { financialIds: [id] }, now).next);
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
      commitData((prev) => applyCascadeDelete(prev, { taskIds: [id] }, now).next);
    },
    [commitData],
  );

  // Demo & Backup
  const loadDemoShowcase = useCallback(async () => {
    const now = nowIso();
    const prev = dataRef.current;
    const { data: demo, sampleBlobs } = buildDemoShowcaseData(prev.settings, { bumpUpdatedAt: now });
    const demoIds = new Set(collectAllEntityIds(demo));
    const nextDeleted: Record<string, string> = { ...(prev.deletedIds || {}) };
    for (const oldId of collectAllEntityIds(prev)) {
      if (!demoIds.has(oldId)) {
        nextDeleted[oldId] = now;
      }
    }
    demoIds.forEach((id) => {
      delete nextDeleted[id];
    });
    demo.deletedIds = nextDeleted;

    revokeAllBlobUrls();
    await clearAllMediaBlobs();
    for (const item of sampleBlobs) {
      await saveMediaBlob(item.assetId, item.blob);
    }
    dbBlockedOrCorruptRef.current = false;
    await enqueueSave(demo);
    dataRef.current = demo;
    setData(demo);
    markDirty(true);
    notify('Loaded optional Cocopeat sample showcase.', 'success');
  }, [enqueueSave, markDirty, notify, revokeAllBlobUrls]);

  const resetWorkspace = useCallback(async () => {
    const now = nowIso();
    const prev = dataRef.current;
    const nextDeleted: Record<string, string> = { ...(prev.deletedIds || {}) };
    for (const oldId of collectAllEntityIds(prev)) {
      nextDeleted[oldId] = now;
    }
    delete nextDeleted['prod_cocopeat_init'];

    const fresh = createInitialWorkspaceData();
    fresh.updatedAt = now;
    fresh.deletedIds = nextDeleted;
    if (fresh.products[0]) {
      fresh.products[0].createdAt = now;
      fresh.products[0].updatedAt = now;
    }
    fresh.settings.theme = prev.settings.theme;
    fresh.settings.sidebarCollapsed = prev.settings.sidebarCollapsed;

    revokeAllBlobUrls();
    await clearAllMediaBlobs();
    dbBlockedOrCorruptRef.current = false;
    await enqueueSave(fresh);
    dataRef.current = fresh;
    setData(fresh);
    markDirty(true);
    navigate({ section: 'dashboard' });
    notify('Workspace reset cleanly. Only Cocopeat starter product kept.', 'info');
  }, [enqueueSave, markDirty, navigate, notify, revokeAllBlobUrls]);

  const exportBackupJson = useCallback(async () => {
    try {
      const current = dataRef.current;
      const blobMap = await loadAllMediaBlobs(current.assets.map((a) => a.id));
      const mediaBlobs: Record<string, { mimeType: string; base64: string }> = {};

      for (const asset of current.assets) {
        const blob = blobMap.get(asset.id);
        if (blob) {
          mediaBlobs[asset.id] = {
            mimeType: blob.type || asset.mimeType || 'application/octet-stream',
            base64: await blobToBase64(blob),
          };
        }
      }

      const bundle = {
        backupVersion: 2,
        exportedAt: nowIso(),
        ...current,
        mediaBlobs,
      };

      const payload = JSON.stringify(bundle);
      const fileBlob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(fileBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `golden-deer-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);

      const bundledCount = Object.keys(mediaBlobs).length;
      const missingCount = current.assets.length - bundledCount;
      notify(
        missingCount > 0
          ? `Backup downloaded (${bundledCount} files bundled; ${missingCount} not cached locally).`
          : `Workspace backup downloaded (${bundledCount} media files bundled).`,
        'success',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to export backup.', 'error');
    }
  }, [notify]);

  const importBackupJson = useCallback(
    async (jsonText: string) => {
      let raw: unknown;
      try {
        raw = JSON.parse(jsonText);
      } catch {
        throw new Error('Invalid JSON file. Please choose a valid Golden Deer Atlas backup.');
      }

      const rawRecord = raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : null;
      if (!rawRecord) {
        throw new Error('Invalid Golden Deer Atlas backup file.');
      }

      const rawWorkspace =
        rawRecord.workspace && typeof rawRecord.workspace === 'object'
          ? rawRecord.workspace
          : rawRecord.data && typeof rawRecord.data === 'object'
            ? rawRecord.data
            : rawRecord;

      if (
        !rawWorkspace ||
        typeof rawWorkspace !== 'object' ||
        !Array.isArray((rawWorkspace as WorkspaceData).products)
      ) {
        throw new Error('Invalid Golden Deer Atlas backup file.');
      }

      const normalized = normalizeWorkspaceData(rawWorkspace);

      // Decode bundled media blobs safely BEFORE clearing existing local media
      const decodedBlobs: Array<{ assetId: string; blob: Blob }> = [];
      let totalBlobBytes = 0;
      const rawMediaMap =
        rawRecord.mediaBlobs && typeof rawRecord.mediaBlobs === 'object' && !Array.isArray(rawRecord.mediaBlobs)
          ? (rawRecord.mediaBlobs as Record<string, unknown>)
          : null;

      if (rawMediaMap) {
        for (const [assetId, entry] of Object.entries(rawMediaMap)) {
          if (!entry || typeof entry !== 'object') continue;
          const rec = entry as { base64?: unknown; mimeType?: unknown };
          if (typeof rec.base64 !== 'string' || !rec.base64) continue;
          const fallbackMime =
            normalized.assets.find((a) => a.id === assetId)?.mimeType || 'application/octet-stream';
          const mime = typeof rec.mimeType === 'string' && rec.mimeType ? rec.mimeType : fallbackMime;
          const blob = base64ToBlob(rec.base64, mime);
          totalBlobBytes += blob.size;
          decodedBlobs.push({ assetId, blob });
        }
      }

      if (totalBlobBytes > 0) {
        await checkStorageQuotaForBytes(totalBlobBytes);
      }

      revokeAllBlobUrls();
      await clearAllMediaBlobs();
      for (const item of decodedBlobs) {
        await saveMediaBlob(item.assetId, item.blob);
      }

      dbBlockedOrCorruptRef.current = false;
      await enqueueSave(normalized);
      dataRef.current = normalized;
      setData(normalized);
      markDirty(true);
      navigate({ section: 'dashboard' });

      notify(
        decodedBlobs.length > 0
          ? `Backup restored successfully (${decodedBlobs.length} media files restored).`
          : 'Backup restored successfully.',
        'success',
      );
    },
    [enqueueSave, markDirty, navigate, notify, revokeAllBlobUrls],
  );

  // GitHub Sync
  const saveGitHubConfig = useCallback((cfg: GitHubSyncConfig) => {
    githubConfigRef.current = cfg;
    setGithubConfig(cfg);
    try {
      localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, []);

  const disconnectGitHub = useCallback(() => {
    const resetCfg: GitHubSyncConfig = {
      ...DEFAULT_GH_CONFIG,
      deviceName: githubConfigRef.current.deviceName || DEFAULT_GH_CONFIG.deviceName,
    };
    githubConfigRef.current = resetCfg;
    setGithubConfig(resetCfg);
    try {
      localStorage.removeItem(GITHUB_CONFIG_KEY);
    } catch {
      // ignore
    }
    notify('Disconnected GitHub sync and cleared token from this browser.', 'info');
  }, [notify]);

  const testGitHub = useCallback(async (cfg?: GitHubSyncConfig) => {
    const target = cfg || githubConfigRef.current;
    const info = await testGitHubConnection(target);
    return `Connected to ${info.fullName} (${info.private ? 'Private' : 'Public'}, default branch: ${info.defaultBranch})`;
  }, []);

  const uploadToGitHub = useCallback(async () => {
    const cfg = githubConfigRef.current;
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      throw new Error('Please set GitHub Username, Repository, and Token first.');
    }
    if (syncLockRef.current) {
      throw new Error('Sync is already running. Please wait for it to finish.');
    }
    syncLockRef.current = true;
    setSyncing(true);
    try {
      const startData = dataRef.current;
      const blobs = await loadAllMediaBlobs(startData.assets.map((a) => a.id));
      const res = await pushToGitHub(cfg, startData, blobs, { mergeBeforePush: true });

      // Save ONLY newly downloaded remote media blobs (never rewrite unchanged blobs)
      for (const item of res.downloadedMedia) {
        await saveMediaBlob(item.assetId, item.blob);
      }

      const concurrentEditsOccurred = dataRef.current !== startData;
      const nextData = concurrentEditsOccurred
        ? mergeWorkspaceData(dataRef.current, res.finalData)
        : res.finalData;

      const survivingAssetIds = new Set(nextData.assets.map((a) => a.id));
      const removedAssetIds = Array.from(blobUrlCacheRef.current.keys()).filter(
        (id) => !survivingAssetIds.has(id),
      );
      if (removedAssetIds.length > 0) {
        revokeBlobUrlsForIds(removedAssetIds);
      }
      await pruneMediaBlobs(survivingAssetIds).catch(() => {});

      dbBlockedOrCorruptRef.current = false;
      await enqueueSave(nextData);
      dataRef.current = nextData;
      setData(nextData);
      markDirty(concurrentEditsOccurred);

      saveGitHubConfig({
        ...githubConfigRef.current,
        lastSyncedCommitSha: res.commitSha,
        lastSyncedAt: nowIso(),
      });

      if (res.failedMedia.length > 0) {
        notify(
          `Uploaded to GitHub, but ${res.failedMedia.length} remote media file(s) failed to download locally.`,
          'error',
        );
      } else if (concurrentEditsOccurred) {
        notify(
          'Uploaded to GitHub. Edits made during sync were kept locally and remain ready to upload.',
          'info',
        );
      } else {
        notify(
          `Uploaded to GitHub! ${res.uploadedMediaCount > 0 ? `(${res.uploadedMediaCount} new files synced)` : 'All devices can now refresh.'}`,
          'success',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub upload failed';
      notify(msg, 'error');
      throw err;
    } finally {
      syncLockRef.current = false;
      setSyncing(false);
    }
  }, [enqueueSave, markDirty, notify, revokeBlobUrlsForIds, saveGitHubConfig]);

  const refreshFromGitHub = useCallback(
    async (mode: 'merge' | 'replace' = 'merge') => {
      const cfg = githubConfigRef.current;
      if (!cfg.owner || !cfg.repo || !cfg.token) {
        throw new Error('Please set GitHub Username, Repository, and Token first.');
      }
      if (syncLockRef.current) {
        throw new Error('Sync is already running. Please wait for it to finish.');
      }
      syncLockRef.current = true;
      setSyncing(true);
      try {
        const startData = dataRef.current;
        const hadUnsyncedAtStart = hasUnsyncedChangesRef.current;
        const existingMediaSet = await getExistingMediaBlobIds();

        const pull = await pullFromGitHub(cfg, existingMediaSet);
        if (!pull.found || !pull.remoteData) {
          notify('No Golden Deer Atlas sync file found on GitHub yet. Upload from one device first!', 'info');
          return;
        }

        for (const item of pull.downloadedMedia) {
          await saveMediaBlob(item.assetId, item.blob);
        }

        const latestLocal = dataRef.current;
        const concurrentEditsOccurred = latestLocal !== startData;
        const nextData: WorkspaceData =
          mode === 'replace'
            ? {
                ...pull.remoteData,
                settings: {
                  ...pull.remoteData.settings,
                  theme: latestLocal.settings.theme,
                  sidebarCollapsed: latestLocal.settings.sidebarCollapsed,
                },
              }
            : mergeWorkspaceData(latestLocal, pull.remoteData);

        const survivingAssetIds = new Set(nextData.assets.map((a) => a.id));
        if (mode === 'replace') {
          revokeAllBlobUrls();
        } else {
          const removedAssetIds = Array.from(blobUrlCacheRef.current.keys()).filter(
            (id) => !survivingAssetIds.has(id),
          );
          if (removedAssetIds.length > 0) {
            revokeBlobUrlsForIds(removedAssetIds);
          }
        }
        await pruneMediaBlobs(survivingAssetIds).catch(() => {});

        dbBlockedOrCorruptRef.current = false;
        await enqueueSave(nextData);
        dataRef.current = nextData;
        setData(nextData);

        const keepUnsynced = mode === 'merge' && (hadUnsyncedAtStart || concurrentEditsOccurred);
        markDirty(keepUnsynced);

        saveGitHubConfig({
          ...githubConfigRef.current,
          lastSyncedCommitSha: pull.commitSha,
          lastSyncedAt: nowIso(),
        });

        if (pull.failedMedia.length > 0) {
          const preview = pull.failedMedia
            .slice(0, 2)
            .map((f) => f.title)
            .join(', ');
          notify(
            `Synced workspace from GitHub, but ${pull.failedMedia.length} media file(s) failed to download (${preview}).`,
            'error',
          );
        } else {
          notify(
            `Synced latest research from GitHub!${pull.downloadedMedia.length ? ` (${pull.downloadedMedia.length} media files downloaded)` : ''}`,
            'success',
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'GitHub refresh failed';
        notify(msg, 'error');
        throw err;
      } finally {
        syncLockRef.current = false;
        setSyncing(false);
      }
    },
    [enqueueSave, markDirty, notify, revokeAllBlobUrls, revokeBlobUrlsForIds, saveGitHubConfig],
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
      restoreCanvasSnapshot,
      addResource,
      updateResource,
      deleteResource,
      dismissConflict,
      resetDismissedConflicts,
      resolveConflictKeepNew,
      markEntryVerified,
      markResourceVerified,
      markCanvasNodeVerified,
      dropResearchClippingToCanvas,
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
      disconnectGitHub,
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
      restoreCanvasSnapshot,
      addResource,
      updateResource,
      deleteResource,
      dismissConflict,
      resetDismissedConflicts,
      resolveConflictKeepNew,
      markEntryVerified,
      markResourceVerified,
      markCanvasNodeVerified,
      dropResearchClippingToCanvas,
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
      disconnectGitHub,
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
