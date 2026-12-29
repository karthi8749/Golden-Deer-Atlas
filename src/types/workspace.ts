export type NavSection =
  | 'dashboard'
  | 'products'
  | 'product-workspace'
  | 'timeline'
  | 'library'
  | 'resources'
  | 'visuals'
  | 'contacts'
  | 'export-knowledge'
  | 'financials'
  | 'tasks'
  | 'settings';

export type ProductTab =
  | 'categories'
  | 'overview'
  | 'canvas'
  | 'timeline'
  | 'notes'
  | 'resources'
  | 'media'
  | 'suppliers'
  | 'buyers'
  | 'financials';

export type CustomFieldType = 'text' | 'number' | 'currency' | 'url' | 'rating' | 'tag';

export interface CustomField {
  id: string;
  label: string;
  value: string;
  type: CustomFieldType;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  coverAssetId?: string;
  tags: string[];
  targetCountries: string[];
  researchStartDate?: string;
  status: string;
  archived: boolean;
  pendingQuestions: string;
  nextPlannedAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchStage {
  id: string;
  productId: string;
  title: string;
  completed: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type CategoryCompletionState = 'not_started' | 'in_progress' | 'completed';

export interface ResearchCategory {
  id: string;
  productId: string;
  name: string;
  description: string;
  completionState: CategoryCompletionState;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type EntryType = 'box' | 'note' | 'decision' | 'finding' | 'question';

export interface EntryRevision {
  id: string;
  savedAt: string;
  title: string;
  content: string;
  decisionRationale?: string;
  customFields: CustomField[];
  changeSummary?: string;
}

export interface ResearchEntry {
  id: string;
  productId?: string;
  categoryId?: string;
  title: string;
  entryType: EntryType;
  content: string;
  decisionRationale?: string;
  customFields: CustomField[];
  tags: string[];
  linkedResourceIds: string[];
  linkedAssetIds: string[];
  revisions: EntryRevision[];
  sourceDate?: string;
  staleAfterDays?: number;
  lastVerifiedAt?: string;
  claimKey?: string;
  archivedByConflict?: boolean;
  archivedReason?: string;
  dependsOnEntryIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export type CanvasNodeType =
  | 'box'
  | 'note'
  | 'link'
  | 'image'
  | 'question'
  | 'decision'
  | 'supplier'
  | 'frame';

export interface CanvasNode {
  id: string;
  productId: string;
  categoryId?: string;
  type: CanvasNodeType;
  title: string;
  body: string;
  x: number;
  y: number;
  width?: number;
  color?: string;
  linkedEntryId?: string;
  linkedResourceId?: string;
  linkedAssetId?: string;
  linkedContactId?: string;
  customFields: CustomField[];
  sourceDate?: string;
  staleAfterDays?: number;
  lastVerifiedAt?: string;
  claimKey?: string;
  updatedAt: string;
}

export interface CanvasEdge {
  id: string;
  productId: string;
  categoryId?: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
  style?: 'solid' | 'dashed';
  updatedAt: string;
}

export interface CanvasStroke {
  id: string;
  productId: string;
  categoryId?: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  updatedAt: string;
}

export interface CanvasArrow {
  id: string;
  productId: string;
  categoryId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  label?: string;
  style?: 'solid' | 'dashed';
  updatedAt: string;
}

export interface SavedResource {
  id: string;
  title: string;
  url: string;
  domain: string;
  sourceType: string;
  takeaway: string;
  summary?: string;
  productId?: string;
  categoryId?: string;
  tags: string[];
  reviewed: boolean;
  sourceDate?: string;
  staleAfterDays?: number;
  lastVerifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  kind: 'image' | 'document';
  filename: string;
  mimeType: string;
  sizeBytes: number;
  title: string;
  caption: string;
  productId?: string;
  categoryId?: string;
  tags: string[];
  githubPath?: string;
  githubRepoKey?: string;
  createdAt: string;
  updatedAt: string;
}

export type ContactRole = 'supplier' | 'buyer' | 'agent' | 'custom';

export interface TradeContact {
  id: string;
  role: ContactRole;
  customRoleLabel?: string;
  name: string;
  company?: string;
  country?: string;
  location?: string;
  email?: string;
  phone?: string;
  website?: string;
  status?: string;
  notes: string;
  pros?: string;
  cons?: string;
  productId?: string;
  customFields: CustomField[];
  linkedAssetIds: string[];
  linkedResourceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ExportKnowledgeItem {
  id: string;
  topic: string;
  title: string;
  summary: string;
  content: string;
  productIds: string[];
  tags: string[];
  customFields: CustomField[];
  linkedResourceIds: string[];
  linkedAssetIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CostItem {
  id: string;
  name: string;
  amount: number;
  basis: 'per_unit' | 'per_shipment';
  notes?: string;
}

export interface FinancialScenario {
  id: string;
  productId?: string;
  name: string;
  currency: string;
  incoterm: string;
  unitLabel: string;
  unitsPerShipment: number;
  sellingPricePerUnit: number;
  exchangeRateToInr?: number;
  costItems: CostItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'todo' | 'in_progress' | 'waiting' | 'done';

export interface ResearchTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;
  productId?: string;
  categoryId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineEvent {
  id: string;
  productId?: string;
  categoryId?: string;
  entityType:
    | 'product'
    | 'category'
    | 'entry'
    | 'revision'
    | 'resource'
    | 'asset'
    | 'contact'
    | 'financial'
    | 'task'
    | 'knowledge';
  entityId: string;
  action: string;
  title: string;
  detail?: string;
  timestamp: string;
}

export interface WorkspaceResumeState {
  lastProductId?: string;
  lastTab?: ProductTab;
  lastCategoryId?: string;
  lastEntryId?: string;
  lastVisitedAt?: string;
}

export interface StaleDefaultsConfig {
  quoteDays: number;
  freightDays: number;
  policyDays: number;
  generalDays: number;
}

export interface WorkspaceSettings {
  theme: 'light' | 'dark';
  businessName: string;
  ownerNote: string;
  defaultCurrency: string;
  sidebarCollapsed: boolean;
  demoBannerDismissed?: boolean;
  staleDefaults?: StaleDefaultsConfig;
}

export interface WorkspaceData {
  schemaVersion: number;
  updatedAt: string;
  deletedIds: Record<string, string>; // id -> deletedAt ISO string for safe two-way sync!
  dismissedConflictKeys?: string[];
  products: Product[];
  stages: ResearchStage[];
  categories: ResearchCategory[];
  entries: ResearchEntry[];
  canvasNodes: CanvasNode[];
  canvasEdges: CanvasEdge[];
  canvasStrokes: CanvasStroke[];
  canvasArrows?: CanvasArrow[];
  resources: SavedResource[];
  assets: MediaAsset[];
  contacts: TradeContact[];
  exportKnowledge: ExportKnowledgeItem[];
  financialScenarios: FinancialScenario[];
  tasks: ResearchTask[];
  timeline: TimelineEvent[];
  resumeState: WorkspaceResumeState;
  settings: WorkspaceSettings;
}

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  deviceName: string;
  lastSyncedCommitSha?: string;
  lastSyncedAt?: string;
}
