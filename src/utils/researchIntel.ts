import {
  CanvasEdge,
  CanvasNode,
  CustomField,
  CustomFieldType,
  ResearchEntry,
  SavedResource,
  StaleDefaultsConfig,
  WorkspaceData,
} from '../types/workspace';
import { LocalAiConfig } from './aiConfig';
import { createId } from './id';

export const DEFAULT_STALE_CONFIG: StaleDefaultsConfig = {
  quoteDays: 14,
  freightDays: 30,
  policyDays: 180,
  generalDays: 90,
};

export type StalenessKind = 'quote' | 'freight' | 'policy' | 'general';

export interface StalenessResult {
  kind: StalenessKind;
  basisDate: string;
  ageDays: number;
  thresholdDays: number;
  status: 'fresh' | 'warning' | 'stale';
  isStale: boolean;
  label: string;
}

export function resolveStaleDefaults(cfg?: Partial<StaleDefaultsConfig>): StaleDefaultsConfig {
  return {
    quoteDays: cfg?.quoteDays && cfg.quoteDays > 0 ? cfg.quoteDays : DEFAULT_STALE_CONFIG.quoteDays,
    freightDays:
      cfg?.freightDays && cfg.freightDays > 0 ? cfg.freightDays : DEFAULT_STALE_CONFIG.freightDays,
    policyDays: cfg?.policyDays && cfg.policyDays > 0 ? cfg.policyDays : DEFAULT_STALE_CONFIG.policyDays,
    generalDays:
      cfg?.generalDays && cfg.generalDays > 0 ? cfg.generalDays : DEFAULT_STALE_CONFIG.generalDays,
  };
}

export function inferStalenessKind(text: string): StalenessKind {
  const s = text.toLowerCase();
  if (/\b(freight|shipping|container|40ft|20ft|fcl|lcl|ocean|sea\s*rate|forwarder|rotterdam|port|logistics|demurrage|baf)\b/.test(s)) {
    return 'freight';
  }
  if (/\b(quote|quotation|price|pricing|rate|cost|fob|cif|exw|supplier|moq|offer|inr|usd|per\s*kg|per\s*ton|per\s*mt|block\s*price)\b/.test(s)) {
    return 'quote';
  }
  if (/\b(duty|tariff|policy|regulation|dgft|customs|hs\s*code|hsn|fssai|phyto|phytosanitary|coir\s*board|gst|tax|compliance|certificate|law|ban|quota)\b/.test(s)) {
    return 'policy';
  }
  return 'general';
}

function getDaysSince(isoOrDate: string, nowMs: number): number {
  const ts = Date.parse(isoOrDate);
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, Math.floor((nowMs - ts) / 86_400_000));
}

export function evaluateStaleness(
  item: {
    title?: string;
    content?: string;
    body?: string;
    takeaway?: string;
    sourceType?: string;
    tags?: string[];
    customFields?: CustomField[];
    sourceDate?: string;
    lastVerifiedAt?: string;
    staleAfterDays?: number;
    createdAt?: string;
    updatedAt?: string;
  },
  defaults?: Partial<StaleDefaultsConfig>,
  nowMs = Date.now(),
): StalenessResult {
  const cfg = resolveStaleDefaults(defaults);
  const blob = [
    item.title || '',
    item.content || '',
    item.body || '',
    item.takeaway || '',
    item.sourceType || '',
    (item.tags || []).join(' '),
    (item.customFields || []).map((f) => `${f.label} ${f.value}`).join(' '),
  ].join(' ');

  const kind = inferStalenessKind(blob);
  const defaultThreshold =
    kind === 'freight'
      ? cfg.freightDays
      : kind === 'quote'
        ? cfg.quoteDays
        : kind === 'policy'
          ? cfg.policyDays
          : cfg.generalDays;

  const thresholdDays =
    item.staleAfterDays && item.staleAfterDays > 0 ? item.staleAfterDays : defaultThreshold;
  const basisDate =
    item.lastVerifiedAt || item.sourceDate || item.updatedAt || item.createdAt || new Date(nowMs).toISOString();
  const ageDays = getDaysSince(basisDate, nowMs);

  let status: 'fresh' | 'warning' | 'stale' = 'fresh';
  if (ageDays >= thresholdDays) status = 'stale';
  else if (ageDays >= Math.floor(thresholdDays * 0.75)) status = 'warning';

  const isStale = status === 'stale';
  const kindLabel =
    kind === 'freight' ? 'Freight' : kind === 'quote' ? 'Quote' : kind === 'policy' ? 'Policy' : 'Note';
  const label = isStale
    ? `Stale ${kindLabel} · ${ageDays}d old (re-verify >${thresholdDays}d)`
    : status === 'warning'
      ? `Review soon · ${ageDays}/${thresholdDays}d`
      : `Fresh · ${ageDays}d old`;

  return { kind, basisDate, ageDays, thresholdDays, status, isStale, label };
}

// ============================================================
//  Claim Extraction & Conflict Detection
// ============================================================

export interface ExtractedClaim {
  claimKey: string;
  label: string;
  rawValue: string;
  numericValue: number;
  unit: string;
  sourceId: string;
  sourceTitle: string;
  sourceDate: string;
}

export interface ResearchConflict {
  id: string;
  claimKey: string;
  label: string;
  entryA: ResearchEntry;
  entryB: ResearchEntry;
  valueA: string;
  valueB: string;
  numA: number;
  numB: number;
  unit: string;
  pctDiff: number;
  severity: 'medium' | 'high';
}

const CLAIM_PATTERNS: Array<{
  key: string;
  label: string;
  regex: RegExp;
  defaultUnit: string;
}> = [
  {
    key: 'freight_rate',
    label: 'Freight Rate',
    regex: /(?:freight|shipping|ocean\s*rate|container\s*(?:cost|rate|freight))[^.\n]{0,40}?(\$|USD|₹|INR|€|EUR)?\s*([\d,]+(?:\.\d+)?)/gi,
    defaultUnit: 'USD',
  },
  {
    key: 'fob_price',
    label: 'FOB Price',
    regex: /\bfob\b[^.\n]{0,28}?(\$|USD|₹|INR|€|EUR)?\s*([\d,]+(?:\.\d+)?)/gi,
    defaultUnit: 'USD',
  },
  {
    key: 'cif_price',
    label: 'CIF Price',
    regex: /\bcif\b[^.\n]{0,28}?(\$|USD|₹|INR|€|EUR)?\s*([\d,]+(?:\.\d+)?)/gi,
    defaultUnit: 'USD',
  },
  {
    key: 'moq',
    label: 'MOQ',
    regex: /\bmoq\b[^.\n]{0,25}?([\d,]+(?:\.\d+)?)\s*(mt|ton|tons|kg|kgs|pcs|blocks|units|containers?)?/gi,
    defaultUnit: 'MT',
  },
  {
    key: 'duty_rate',
    label: 'Import/Export Duty',
    regex: /(?:import\s*duty|export\s*duty|customs\s*duty|tariff|duty\s*rate)[^.\n]{0,25}?([\d]+(?:\.\d+)?)\s*%/gi,
    defaultUnit: '%',
  },
  {
    key: 'gst_rate',
    label: 'GST Rate',
    regex: /\bgst\b[^.\n]{0,20}?([\d]+(?:\.\d+)?)\s*%/gi,
    defaultUnit: '%',
  },
  {
    key: 'lead_time',
    label: 'Lead Time',
    regex: /lead\s*time[^.\n]{0,25}?([\d]+(?:\.\d+)?)\s*(days?|weeks?)/gi,
    defaultUnit: 'days',
  },
  {
    key: 'humidity',
    label: 'Moisture / Humidity',
    regex: /(?:moisture|humidity)[^.\n]{0,22}?([\d]+(?:\.\d+)?)\s*%/gi,
    defaultUnit: '%',
  },
  {
    key: 'ec_level',
    label: 'EC Level',
    regex: /\bec(?:\s*level)?\b[^.\n]{0,20}?([\d]+(?:\.\d+)?)\s*(ms\/cm|ds\/m)?/gi,
    defaultUnit: 'mS/cm',
  },
];

function normalizeClaimKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeUnit(u?: string, fallback = ''): string {
  const s = (u || '').trim().toUpperCase();
  if (s === '$' || s === 'USD') return 'USD';
  if (s === '₹' || s === 'INR' || s === 'RS') return 'INR';
  if (s === '€' || s === 'EUR') return 'EUR';
  if (s === 'TON' || s === 'TONS' || s === 'MT') return 'MT';
  if (s === 'KG' || s === 'KGS') return 'KG';
  if (s === 'DAY' || s === 'DAYS') return 'days';
  if (s === 'WEEK' || s === 'WEEKS') return 'weeks';
  return u?.trim() || fallback;
}

function parseFirstNumber(text: string): { num: number; unit: string } | null {
  const m = text.match(/(\$|USD|₹|INR|€|EUR)?\s*([\d,]+(?:\.\d+)?)\s*(%|mt|tons?|kgs?|days?|weeks?|ms\/cm|ds\/m)?/i);
  if (!m) return null;
  const num = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const unit = normalizeUnit(m[1] || m[3] || '');
  return { num, unit };
}

function mapFieldLabelToClaimKey(label: string): string {
  const n = normalizeClaimKey(label);
  if (/freight|shipping|ocean|container_rate|container_cost/.test(n)) return 'freight_rate';
  if (/\bfob\b/.test(label.toLowerCase())) return 'fob_price';
  if (/\bcif\b/.test(label.toLowerCase())) return 'cif_price';
  if (/\bmoq\b|min_order/.test(n)) return 'moq';
  if (/duty|tariff/.test(n)) return 'duty_rate';
  if (/gst/.test(n)) return 'gst_rate';
  if (/lead_time/.test(n)) return 'lead_time';
  if (/moisture|humidity/.test(n)) return 'humidity';
  if (/^ec(_level)?$/.test(n)) return 'ec_level';
  return n;
}

export function extractClaimsFromEntry(entry: ResearchEntry): ExtractedClaim[] {
  const claims: ExtractedClaim[] = [];
  const seenKeys = new Set<string>();
  const sourceDate = entry.lastVerifiedAt || entry.sourceDate || entry.updatedAt || entry.createdAt;

  // 1. Custom fields (highest precision)
  for (const field of entry.customFields || []) {
    if (!field.label?.trim() || !field.value?.trim()) continue;
    const parsed = parseFirstNumber(field.value);
    if (!parsed) continue;
    const claimKey = mapFieldLabelToClaimKey(field.label);
    if (!claimKey || seenKeys.has(claimKey)) continue;
    seenKeys.add(claimKey);
    claims.push({
      claimKey,
      label: field.label.trim(),
      rawValue: field.value.trim(),
      numericValue: parsed.num,
      unit: parsed.unit || (field.type === 'currency' ? 'USD' : ''),
      sourceId: entry.id,
      sourceTitle: entry.title,
      sourceDate,
    });
  }

  // 2. Body + title text regex patterns
  const text = `${entry.title}\n${entry.content || ''}`;
  for (const pat of CLAIM_PATTERNS) {
    if (seenKeys.has(pat.key)) continue;
    pat.regex.lastIndex = 0;
    const m = pat.regex.exec(text);
    if (!m) continue;
    let rawNum = '';
    let unit = pat.defaultUnit;
    if (pat.key === 'freight_rate' || pat.key === 'fob_price' || pat.key === 'cif_price') {
      unit = normalizeUnit(m[1], pat.defaultUnit);
      rawNum = m[2];
    } else if (pat.key === 'duty_rate' || pat.key === 'gst_rate' || pat.key === 'humidity') {
      rawNum = m[1];
      unit = '%';
    } else {
      rawNum = m[1];
      unit = normalizeUnit(m[2], pat.defaultUnit);
    }
    const num = Number(rawNum.replace(/,/g, ''));
    if (!Number.isFinite(num)) continue;
    seenKeys.add(pat.key);
    claims.push({
      claimKey: pat.key,
      label: pat.label,
      rawValue:
        unit === 'USD'
          ? `$${rawNum}`
          : unit === 'INR'
            ? `₹${rawNum}`
            : unit === 'EUR'
              ? `€${rawNum}`
              : unit === '%'
                ? `${rawNum}%`
                : `${rawNum} ${unit}`.trim(),
      numericValue: num,
      unit,
      sourceId: entry.id,
      sourceTitle: entry.title,
      sourceDate,
    });
  }

  return claims;
}

export function makeConflictId(claimKey: string, idA: string, idB: string): string {
  const [x, y] = [idA, idB].sort();
  return `conflict:${claimKey}:${x}:${y}`;
}

export function detectProductConflicts(
  entries: ResearchEntry[],
  productId?: string,
  dismissedKeys?: string[],
): ResearchConflict[] {
  const dismissed = new Set(dismissedKeys || []);
  const active = entries.filter(
    (e) =>
      !e.archivedByConflict &&
      (!productId || e.productId === productId),
  );

  const byKey = new Map<string, Array<{ entry: ResearchEntry; claim: ExtractedClaim }>>();
  for (const entry of active) {
    const claims = extractClaimsFromEntry(entry);
    for (const claim of claims) {
      const list = byKey.get(claim.claimKey) || [];
      list.push({ entry, claim });
      byKey.set(claim.claimKey, list);
    }
  }

  const conflicts: ResearchConflict[] = [];
  for (const [claimKey, list] of byKey.entries()) {
    if (list.length < 2) continue;
    // Compare pairs chronologically (older vs newer)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.entry.id === b.entry.id) continue;
        // Skip incomparable currencies/units if both are non-empty and differ
        if (a.claim.unit && b.claim.unit && a.claim.unit.toLowerCase() !== b.claim.unit.toLowerCase()) {
          continue;
        }
        const nA = a.claim.numericValue;
        const nB = b.claim.numericValue;
        if (nA === nB) continue;
        const denom = Math.max(Math.abs(nA), 0.0001);
        const pctDiff = Math.abs(((nB - nA) / denom) * 100);
        // Only alert if difference is meaningful (> 2% or absolute delta for percentages/EC)
        const isTiny =
          (a.claim.unit === '%' || a.claim.unit === 'mS/cm' ? Math.abs(nB - nA) < 0.2 : pctDiff < 2);
        if (isTiny) continue;

        const id = makeConflictId(claimKey, a.entry.id, b.entry.id);
        if (dismissed.has(id)) continue;

        // Order older first (entryA = older, entryB = newer)
        const tA = Date.parse(a.claim.sourceDate) || 0;
        const tB = Date.parse(b.claim.sourceDate) || 0;
        const [older, newer] = tA <= tB ? [a, b] : [b, a];
        const signedPct =
          older.claim.numericValue === 0
            ? 100
            : ((newer.claim.numericValue - older.claim.numericValue) / Math.abs(older.claim.numericValue)) *
              100;

        conflicts.push({
          id,
          claimKey,
          label: newer.claim.label || older.claim.label,
          entryA: older.entry,
          entryB: newer.entry,
          valueA: older.claim.rawValue,
          valueB: newer.claim.rawValue,
          numA: older.claim.numericValue,
          numB: newer.claim.numericValue,
          unit: newer.claim.unit || older.claim.unit,
          pctDiff: Number(signedPct.toFixed(1)),
          severity: Math.abs(signedPct) >= 15 ? 'high' : 'medium',
        });
      }
    }
  }

  return conflicts.sort((x, y) => {
    if (x.severity !== y.severity) return x.severity === 'high' ? -1 : 1;
    return Math.abs(y.pctDiff) - Math.abs(x.pctDiff);
  });
}

// ============================================================
//  Citation Graph & Downstream Impact Analysis
// ============================================================

export interface CitationTrail {
  node: CanvasNode;
  linkedEntry?: ResearchEntry;
  sources: Array<{ kind: 'resource' | 'node' | 'entry'; id: string; title: string; subtitle?: string; url?: string; edgeLabel?: string }>;
  backlinks: Array<{ kind: 'node' | 'entry'; id: string; title: string; subtitle?: string; edgeLabel?: string }>;
  downstreamNodes: CanvasNode[];
  downstreamNodeIds: Set<string>;
  downstreamEdgeIds: Set<string>;
}

export function buildCitationTrail(
  nodeId: string,
  data: WorkspaceData,
  productId: string,
): CitationTrail | null {
  const node = data.canvasNodes.find((n) => n.id === nodeId && n.productId === productId);
  if (!node) return null;

  const productNodes = data.canvasNodes.filter((n) => n.productId === productId);
  const nodeMap = new Map(productNodes.map((n) => [n.id, n]));
  const productEdges = data.canvasEdges.filter((e) => e.productId === productId);
  const resourceMap = new Map(data.resources.map((r) => [r.id, r]));
  const entryMap = new Map(data.entries.map((e) => [e.id, e]));

  const linkedEntry = node.linkedEntryId ? entryMap.get(node.linkedEntryId) : undefined;
  const sources: CitationTrail['sources'] = [];
  const seenSources = new Set<string>();

  if (node.linkedResourceId) {
    const r = resourceMap.get(node.linkedResourceId);
    if (r) {
      seenSources.add(`res:${r.id}`);
      sources.push({
        kind: 'resource',
        id: r.id,
        title: r.title,
        subtitle: r.domain || r.sourceType,
        url: r.url,
      });
    }
  }
  if (linkedEntry) {
    for (const rid of linkedEntry.linkedResourceIds || []) {
      if (seenSources.has(`res:${rid}`)) continue;
      const r = resourceMap.get(rid);
      if (r) {
        seenSources.add(`res:${r.id}`);
        sources.push({
          kind: 'resource',
          id: r.id,
          title: r.title,
          subtitle: r.domain || r.sourceType,
          url: r.url,
        });
      }
    }
    for (const depId of linkedEntry.dependsOnEntryIds || []) {
      const dep = entryMap.get(depId);
      if (dep) {
        sources.push({
          kind: 'entry',
          id: dep.id,
          title: dep.title,
          subtitle: 'Depends on note',
        });
      }
    }
  }

  // Incoming canvas edges -> either source or backlink depending on relation label
  const backlinks: CitationTrail['backlinks'] = [];
  for (const edge of productEdges) {
    if (edge.toNodeId === node.id) {
      const from = nodeMap.get(edge.fromNodeId);
      if (!from) continue;
      const lbl = (edge.label || '').toLowerCase();
      if (from.type === 'link' || /support|cite|source|evidence|update/.test(lbl)) {
        sources.push({
          kind: 'node',
          id: from.id,
          title: from.title,
          subtitle: from.type,
          edgeLabel: edge.label,
        });
      } else {
        backlinks.push({
          kind: 'node',
          id: from.id,
          title: from.title,
          subtitle: from.type,
          edgeLabel: edge.label,
        });
      }
    }
  }

  // Outgoing edges BFS -> downstream impact
  const downstreamNodeIds = new Set<string>();
  const downstreamEdgeIds = new Set<string>();
  const queue: string[] = [node.id];
  const visited = new Set<string>([node.id]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of productEdges) {
      if (edge.fromNodeId === cur) {
        const target = nodeMap.get(edge.toNodeId);
        if (!target) continue;
        downstreamEdgeIds.add(edge.id);
        if (!visited.has(target.id)) {
          visited.add(target.id);
          downstreamNodeIds.add(target.id);
          queue.push(target.id);
        }
      }
    }
  }

  // Also include entries that explicitly cite this linkedEntry
  if (linkedEntry) {
    for (const e of data.entries) {
      if (e.productId === productId && (e.dependsOnEntryIds || []).includes(linkedEntry.id)) {
        backlinks.push({
          kind: 'entry',
          id: e.id,
          title: e.title,
          subtitle: 'Cites this note',
        });
      }
    }
  }

  const downstreamNodes = Array.from(downstreamNodeIds)
    .map((id) => nodeMap.get(id))
    .filter((n): n is CanvasNode => Boolean(n));

  return {
    node,
    linkedEntry,
    sources,
    backlinks,
    downstreamNodes,
    downstreamNodeIds,
    downstreamEdgeIds,
  };
}

// ============================================================
//  Web Clipping Extraction (Offline Heuristic + Optional AI)
// ============================================================

export interface ExtractedCardDraft {
  id: string;
  selected: boolean;
  type: 'finding' | 'question' | 'box' | 'decision';
  title: string;
  body: string;
  claimKey?: string;
}

export interface SuggestedEdgeDraft {
  id: string;
  selected: boolean;
  targetNodeId: string;
  targetTitle: string;
  label: 'supports' | 'contradicts' | 'updates' | 'depends on' | 'related';
  reason: string;
}

export interface ClippingExtractionResult {
  engine: 'local' | 'openai' | 'gemini';
  title: string;
  summary: string;
  sourceDate: string;
  tags: string[];
  customFields: CustomField[];
  cards: ExtractedCardDraft[];
  suggestedEdges: SuggestedEdgeDraft[];
}

function detectDateInText(text: string): string | null {
  // ISO date YYYY-MM-DD
  const iso = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (iso) return iso[0];
  // Month YYYY
  const monthNames =
    'jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december';
  const m = text.match(new RegExp(`\\b(${monthNames})\\s+(20\\d{2})\\b`, 'i'));
  if (m) {
    const d = Date.parse(`${m[1]} 1, ${m[2]}`);
    if (Number.isFinite(d)) return new Date(d).toISOString().slice(0, 10);
  }
  return null;
}

const DOMAIN_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'into', 'about',
  'more', 'than', 'when', 'what', 'which', 'were', 'been', 'also', 'only', 'their', 'there',
  'would', 'could', 'should', 'cost', 'rate', 'price', 'data', 'info', 'note', 'export', 'import',
]);

function tokenizeKeywords(text: string): Set<string> {
  const out = new Set<string>();
  const words = text.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  for (const w of words) {
    if (!DOMAIN_STOPWORDS.has(w)) out.add(w);
  }
  return out;
}

function suggestEdgesAgainstNodes(
  extractedText: string,
  extractedFields: CustomField[],
  existingNodes: CanvasNode[],
): SuggestedEdgeDraft[] {
  const clipTokens = tokenizeKeywords(extractedText);
  const clipClaims = new Map<string, number>();
  for (const f of extractedFields) {
    const k = mapFieldLabelToClaimKey(f.label);
    const parsed = parseFirstNumber(f.value);
    if (k && parsed) clipClaims.set(k, parsed.num);
  }

  const results: SuggestedEdgeDraft[] = [];
  for (const node of existingNodes) {
    if (node.type === 'frame' || node.type === 'image') continue;
    const nodeText = `${node.title} ${node.body} ${(node.customFields || []).map((f) => `${f.label} ${f.value}`).join(' ')}`;

    // Check claim match first (strongest signal!)
    let matchedClaim: { key: string; diff: boolean; label: string } | null = null;
    for (const f of node.customFields || []) {
      const k = mapFieldLabelToClaimKey(f.label);
      if (clipClaims.has(k)) {
        const parsed = parseFirstNumber(f.value);
        if (parsed) {
          matchedClaim = {
            key: k,
            diff: parsed.num !== clipClaims.get(k)!,
            label: f.label,
          };
          break;
        }
      }
    }

    if (matchedClaim) {
      results.push({
        id: createId('sedge'),
        selected: true,
        targetNodeId: node.id,
        targetTitle: node.title,
        label: matchedClaim.diff ? 'contradicts' : 'supports',
        reason: matchedClaim.diff
          ? `Different value for "${matchedClaim.label}"`
          : `Confirms "${matchedClaim.label}"`,
      });
      continue;
    }

    // Fallback: keyword overlap
    const nodeTokens = tokenizeKeywords(nodeText);
    const shared: string[] = [];
    for (const t of nodeTokens) {
      if (clipTokens.has(t)) shared.push(t);
    }
    if (shared.length >= 2) {
      results.push({
        id: createId('sedge'),
        selected: shared.length >= 3,
        targetNodeId: node.id,
        targetTitle: node.title,
        label: /price|rate|freight|quote|updated|new|revised/i.test(extractedText)
          ? 'updates'
          : 'supports',
        reason: `Shared topics: ${shared.slice(0, 3).join(', ')}`,
      });
    }
  }

  return results.slice(0, 6);
}

export function extractResearchClippingLocal(
  rawText: string,
  url: string,
  providedTitle: string,
  existingNodes: CanvasNode[],
  overrideSourceDate?: string,
): ClippingExtractionResult {
  const cleanText = rawText.trim();
  const lines = cleanText
    .split(/\r?\n+/)
    .map((l) => l.replace(/^[-*•]\s*/, '').trim())
    .filter((l) => l.length > 0);

  const sentences = cleanText
    .replace(/\r?\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);

  const guessedTitle =
    providedTitle.trim() ||
    (lines[0] && lines[0].length <= 80 ? lines[0] : '') ||
    (url ? url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : 'Research Clipping');

  const sourceDate = overrideSourceDate || detectDateInText(cleanText) || new Date().toISOString().slice(0, 10);

  // Extract structured fields using claim patterns + HS code
  const fakeEntry: ResearchEntry = {
    id: 'tmp',
    title: guessedTitle,
    entryType: 'finding',
    content: cleanText,
    customFields: [],
    tags: [],
    linkedResourceIds: [],
    linkedAssetIds: [],
    revisions: [],
    createdAt: sourceDate,
    updatedAt: sourceDate,
  };
  const claims = extractClaimsFromEntry(fakeEntry);
  const customFields: CustomField[] = claims.map((c) => {
    let type: CustomFieldType = 'text';
    if (c.unit === 'USD' || c.unit === 'INR' || c.unit === 'EUR') type = 'currency';
    else if (/^\d/.test(c.rawValue)) type = 'number';
    return {
      id: createId('fld'),
      label: c.label,
      value: c.rawValue,
      type,
    };
  });

  // Detect HS Code
  const hsMatch = cleanText.match(/\b(?:hs|hsn)\s*(?:code)?\s*[:#-]?\s*(\d{4,8})\b/i);
  if (hsMatch && !customFields.some((f) => /hs/i.test(f.label))) {
    customFields.push({
      id: createId('fld'),
      label: 'HS Code',
      value: hsMatch[1],
      type: 'text',
    });
  }

  // Score sentences for key findings
  const questionLines = sentences.filter((s) => s.endsWith('?') || /\b(verify|check|confirm|unclear|tbd|ask supplier|whether)\b/i.test(s));
  const factCandidates = sentences
    .filter((s) => !questionLines.includes(s))
    .map((s) => {
      let score = 0;
      if (/\d/.test(s)) score += 3;
      if (/(\$|₹|€|%|mt|kg|fob|cif|moq|duty|freight|container|hs|ec|moisture|lead time)/i.test(s)) score += 4;
      if (s.length >= 35 && s.length <= 200) score += 2;
      return { s, score };
    })
    .sort((a, b) => b.score - a.score);

  const topFacts = factCandidates.slice(0, 3).map((x) => x.s);
  const summary =
    topFacts.length > 0
      ? topFacts.slice(0, 2).join(' ')
      : cleanText.slice(0, 240) + (cleanText.length > 240 ? '…' : '');

  const cards: ExtractedCardDraft[] = [];
  for (const fact of topFacts.slice(0, 2)) {
    const firstWords = fact.split(/\s+/).slice(0, 7).join(' ');
    cards.push({
      id: createId('card'),
      selected: true,
      type: 'finding',
      title: firstWords.replace(/[,:;.]$/, ''),
      body: fact,
      claimKey: claims[0]?.claimKey,
    });
  }

  if (questionLines.length > 0) {
    cards.push({
      id: createId('card'),
      selected: true,
      type: 'question',
      title: 'Open Question to Verify',
      body: questionLines.slice(0, 2).join('\n'),
    });
  } else if (customFields.length > 0) {
    cards.push({
      id: createId('card'),
      selected: true,
      type: 'question',
      title: `Verify ${customFields[0].label}`,
      body: `Confirm whether ${customFields[0].label} (${customFields[0].value}) still holds for target market and shipment terms.`,
    });
  }

  // Tags
  const tags: string[] = [];
  const kind = inferStalenessKind(`${guessedTitle} ${cleanText}`);
  if (kind !== 'general') tags.push(kind);
  if (/supplier|vendor|factory|mill/i.test(cleanText)) tags.push('supplier');
  if (/buyer|importer|client|eu|usa|netherlands|dubai/i.test(cleanText)) tags.push('market');
  if (hsMatch) tags.push('customs');

  const suggestedEdges = suggestEdgesAgainstNodes(
    `${guessedTitle} ${cleanText}`,
    customFields,
    existingNodes,
  );

  return {
    engine: 'local',
    title: guessedTitle,
    summary,
    sourceDate,
    tags,
    customFields,
    cards,
    suggestedEdges,
  };
}

export async function extractResearchClippingWithAI(
  rawText: string,
  url: string,
  providedTitle: string,
  existingNodes: CanvasNode[],
  aiConfig: LocalAiConfig,
  overrideSourceDate?: string,
): Promise<ClippingExtractionResult> {
  const existingSummary = existingNodes
    .filter((n) => n.type !== 'frame' && n.type !== 'image')
    .slice(0, 25)
    .map((n) => `- id: ${n.id} | type: ${n.type} | title: ${n.title} | body: ${(n.body || '').slice(0, 120)}`)
    .join('\n');

  const systemPrompt =
    'You are an export business research assistant. Extract structured JSON ONLY (no markdown fences) with keys: title (string), summary (string, 1-2 sentences), sourceDate (YYYY-MM-DD or empty), tags (string[]), customFields ([{label, value, type: "text"|"number"|"currency"}]), cards ([{type: "finding"|"question"|"decision"|"box", title, body}]), edgeSuggestions ([{targetNodeId, label: "supports"|"contradicts"|"updates"|"depends on"|"related", reason}]).';
  const userPrompt = `URL: ${url || '(none)'}\nTitle hint: ${providedTitle || '(none)'}\nExisting Canvas Nodes:\n${existingSummary || '(none)'}\n\nClipping Text:\n${rawText.slice(0, 6000)}`;

  let jsonText = '';
  if (aiConfig.provider === 'openai') {
    const model = aiConfig.model || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiConfig.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error (${res.status})`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    jsonText = data.choices?.[0]?.message?.content || '';
  } else if (aiConfig.provider === 'gemini') {
    const model = aiConfig.model || 'gemini-2.0-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      }),
    });
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else {
    throw new Error('No AI provider configured.');
  }

  const parsed = JSON.parse(jsonText.replace(/^```json\s*|\s*```$/g, '').trim()) as {
    title?: string;
    summary?: string;
    sourceDate?: string;
    tags?: string[];
    customFields?: Array<{ label?: string; value?: string; type?: string }>;
    cards?: Array<{ type?: string; title?: string; body?: string }>;
    edgeSuggestions?: Array<{ targetNodeId?: string; label?: string; reason?: string }>;
  };

  const validNodes = new Map(existingNodes.map((n) => [n.id, n]));
  const customFields: CustomField[] = (parsed.customFields || [])
    .filter((f) => f.label && f.value)
    .map((f) => ({
      id: createId('fld'),
      label: String(f.label),
      value: String(f.value),
      type: f.type === 'currency' || f.type === 'number' ? f.type : 'text',
    }));

  const cards: ExtractedCardDraft[] = (parsed.cards || [])
    .filter((c) => c.title || c.body)
    .slice(0, 5)
    .map((c) => ({
      id: createId('card'),
      selected: true,
      type:
        c.type === 'question' || c.type === 'decision' || c.type === 'box' ? c.type : 'finding',
      title: String(c.title || 'Research Note'),
      body: String(c.body || ''),
    }));

  const suggestedEdges: SuggestedEdgeDraft[] = (parsed.edgeSuggestions || [])
    .filter((e) => e.targetNodeId && validNodes.has(e.targetNodeId))
    .slice(0, 6)
    .map((e) => {
      const target = validNodes.get(e.targetNodeId!)!;
      const lbl = e.label;
      const safeLabel: SuggestedEdgeDraft['label'] =
        lbl === 'contradicts' || lbl === 'updates' || lbl === 'depends on' || lbl === 'related'
          ? lbl
          : 'supports';
      return {
        id: createId('sedge'),
        selected: true,
        targetNodeId: target.id,
        targetTitle: target.title,
        label: safeLabel,
        reason: String(e.reason || 'AI semantic link'),
      };
    });

  return {
    engine: aiConfig.provider,
    title: parsed.title || providedTitle || 'Research Clipping',
    summary: parsed.summary || '',
    sourceDate: overrideSourceDate || parsed.sourceDate || new Date().toISOString().slice(0, 10),
    tags: Array.isArray(parsed.tags) ? parsed.tags.map(String).slice(0, 6) : [],
    customFields,
    cards: cards.length > 0 ? cards : extractResearchClippingLocal(rawText, url, providedTitle, existingNodes).cards,
    suggestedEdges,
  };
}

export function getProductStaleSummary(
  data: WorkspaceData,
  productId: string,
): {
  staleEntries: Array<{ entry: ResearchEntry; info: StalenessResult }>;
  staleResources: Array<{ resource: SavedResource; info: StalenessResult }>;
  staleNodes: Array<{ node: CanvasNode; info: StalenessResult }>;
  total: number;
} {
  const defaults = data.settings.staleDefaults;
  const nowMs = Date.now();
  const staleEntries = data.entries
    .filter((e) => e.productId === productId && !e.archivedByConflict)
    .map((entry) => ({ entry, info: evaluateStaleness(entry, defaults, nowMs) }))
    .filter((x) => x.info.isStale);
  const staleResources = data.resources
    .filter((r) => r.productId === productId)
    .map((resource) => ({ resource, info: evaluateStaleness(resource, defaults, nowMs) }))
    .filter((x) => x.info.isStale);
  const staleNodes = data.canvasNodes
    .filter((n) => n.productId === productId && n.type !== 'frame' && n.type !== 'image')
    .map((node) => ({ node, info: evaluateStaleness(node, defaults, nowMs) }))
    .filter((x) => x.info.isStale);

  return {
    staleEntries,
    staleResources,
    staleNodes,
    total: staleEntries.length + staleResources.length + staleNodes.length,
  };
}
