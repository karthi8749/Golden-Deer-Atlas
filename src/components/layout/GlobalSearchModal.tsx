import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Calculator,
  CheckSquare,
  FolderKanban,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

const MAX_RESULTS = 40;

interface SearchHit {
  id: string;
  group: string;
  kind: string;
  title: string;
  subtitle: string;
  onSelect: () => void;
  icon: React.FC<{ className?: string }>;
}

export const GlobalSearchModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { data, openProduct, navigate } = useWorkspace();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleClose = useCallback(() => {
    setQuery('');
    setActiveIndex(0);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    setActiveIndex(0);
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const { items: results, total: totalMatches } = useMemo<{ items: SearchHit[]; total: number }>(() => {
    if (!open) return { items: [], total: 0 };

    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];

    const productById = new Map(data.products.map((p) => [p.id, p]));
    const categoryById = new Map(data.categories.map((c) => [c.id, c]));

    const match = (...parts: Array<string | undefined>) =>
      !q || parts.some((p) => (p || '').toLowerCase().includes(q));

    for (const p of data.products) {
      if (
        match(
          p.name,
          p.description,
          p.status,
          p.tags.join(' '),
          p.targetCountries.join(' '),
          p.pendingQuestions,
          p.nextPlannedAction,
        )
      ) {
        hits.push({
          id: p.id,
          group: 'Product',
          kind: 'Product',
          title: p.name,
          subtitle: p.description || p.status,
          icon: FolderKanban,
          onSelect: () => {
            openProduct(p.id, 'categories');
            handleClose();
          },
        });
      }
    }

    for (const c of data.categories) {
      const prod = productById.get(c.productId);
      if (!prod) continue;
      if (match(c.name, c.description, prod.name)) {
        hits.push({
          id: c.id,
          group: 'Category',
          kind: 'Category',
          title: c.name,
          subtitle: `${prod.name} · ${c.description || 'Research category'}`,
          icon: FolderKanban,
          onSelect: () => {
            openProduct(prod.id, 'categories', c.id);
            handleClose();
          },
        });
      }
    }

    for (const e of data.entries) {
      const prod = e.productId ? productById.get(e.productId) : undefined;
      const validCat =
        prod &&
        e.categoryId &&
        data.categories.some((c) => c.id === e.categoryId && c.productId === prod.id)
          ? categoryById.get(e.categoryId)
          : undefined;
      const cfText = (e.customFields || []).map((f) => `${f.label} ${f.value}`).join(' ');
      if (
        match(
          e.title,
          e.content,
          e.decisionRationale,
          cfText,
          (e.tags || []).join(' '),
          prod?.name,
          validCat?.name,
        )
      ) {
        const entryKind =
          e.entryType === 'decision'
            ? 'Decision'
            : e.entryType === 'question'
              ? 'Question'
              : e.entryType === 'finding'
                ? 'Finding'
                : 'Research';
        hits.push({
          id: e.id,
          group: 'Research',
          kind: entryKind,
          title: e.title,
          subtitle: `${prod?.name || 'General'}${validCat ? ` / ${validCat.name}` : ''}${e.content ? ` · ${e.content.slice(0, 80)}` : ''}`,
          icon: BookOpen,
          onSelect: () => {
            if (prod) {
              openProduct(prod.id, validCat ? 'categories' : 'notes', validCat?.id, e.id);
            } else {
              navigate({ section: 'library' });
            }
            handleClose();
          },
        });
      }
    }

    for (const node of data.canvasNodes) {
      const prod = productById.get(node.productId);
      if (!prod) continue;
      const validCat =
        node.categoryId &&
        data.categories.some((c) => c.id === node.categoryId && c.productId === prod.id)
          ? categoryById.get(node.categoryId)
          : undefined;
      const cfText = (node.customFields || []).map((f) => `${f.label} ${f.value}`).join(' ');
      if (match(node.title, node.body, cfText, node.type, prod.name, validCat?.name)) {
        hits.push({
          id: node.id,
          group: 'Canvas',
          kind: 'Canvas Card',
          title: node.title || node.body.slice(0, 50) || 'Canvas Card',
          subtitle: `${prod.name}${validCat ? ` / ${validCat.name}` : ''}${node.body ? ` · ${node.body.slice(0, 80)}` : ` · ${node.type}`}`,
          icon: LayoutGrid,
          onSelect: () => {
            openProduct(prod.id, validCat ? 'categories' : 'canvas', validCat?.id);
            handleClose();
          },
        });
      }
    }

    for (const sc of data.financialScenarios) {
      const prod = sc.productId ? productById.get(sc.productId) : undefined;
      const costText = (sc.costItems || [])
        .map((ci) => `${ci.name} ${ci.notes || ''}`)
        .join(' ');
      if (match(sc.name, sc.currency, sc.incoterm, sc.unitLabel, costText, sc.notes, prod?.name)) {
        hits.push({
          id: sc.id,
          group: 'Financial',
          kind: 'Financial',
          title: sc.name,
          subtitle: `${prod ? prod.name : 'General'} · ${sc.incoterm} · ${sc.currency}${sc.notes ? ` — ${sc.notes.slice(0, 60)}` : ''}`,
          icon: Calculator,
          onSelect: () => {
            if (prod) openProduct(prod.id, 'financials');
            else navigate({ section: 'financials' });
            handleClose();
          },
        });
      }
    }

    for (const r of data.resources) {
      const prod = r.productId ? productById.get(r.productId) : undefined;
      const validCat =
        prod &&
        r.categoryId &&
        data.categories.some((c) => c.id === r.categoryId && c.productId === prod.id)
          ? categoryById.get(r.categoryId)
          : undefined;
      if (
        match(
          r.title,
          r.url,
          r.domain,
          r.sourceType,
          r.takeaway,
          (r.tags || []).join(' '),
          prod?.name,
          validCat?.name,
        )
      ) {
        hits.push({
          id: r.id,
          group: 'Link',
          kind: 'Link',
          title: r.title,
          subtitle: `${r.domain || r.sourceType || 'Link'}${prod ? ` · ${prod.name}` : ''}${validCat ? ` / ${validCat.name}` : ''}${r.takeaway ? ` — ${r.takeaway.slice(0, 60)}` : ''}`,
          icon: Link2,
          onSelect: () => {
            if (prod) openProduct(prod.id, 'resources');
            else navigate({ section: 'resources' });
            handleClose();
          },
        });
      }
    }

    for (const a of data.assets) {
      const prod = a.productId ? productById.get(a.productId) : undefined;
      const validCat =
        prod &&
        a.categoryId &&
        data.categories.some((c) => c.id === a.categoryId && c.productId === prod.id)
          ? categoryById.get(a.categoryId)
          : undefined;
      if (
        match(
          a.title,
          a.filename,
          a.caption,
          a.mimeType,
          a.kind,
          (a.tags || []).join(' '),
          prod?.name,
          validCat?.name,
        )
      ) {
        hits.push({
          id: a.id,
          group: 'Media',
          kind: a.kind === 'image' ? 'Image' : 'Document',
          title: a.title || a.filename,
          subtitle: `${a.filename}${prod ? ` · ${prod.name}` : ''}${validCat ? ` / ${validCat.name}` : ''}${a.caption ? ` — ${a.caption.slice(0, 60)}` : ''}`,
          icon: ImageIcon,
          onSelect: () => {
            if (prod) openProduct(prod.id, 'media');
            else navigate({ section: 'visuals' });
            handleClose();
          },
        });
      }
    }

    for (const c of data.contacts) {
      const prod = c.productId ? productById.get(c.productId) : undefined;
      const cfText = (c.customFields || []).map((f) => `${f.label} ${f.value}`).join(' ');
      if (
        match(
          c.name,
          c.company,
          c.country,
          c.location,
          c.phone,
          c.email,
          c.website,
          c.notes,
          c.pros,
          c.cons,
          c.status,
          c.customRoleLabel,
          cfText,
          prod?.name,
        )
      ) {
        hits.push({
          id: c.id,
          group: 'Contact',
          kind: c.role === 'custom' && c.customRoleLabel ? c.customRoleLabel : c.role,
          title: c.name,
          subtitle:
            [c.company, c.country, c.location, c.phone, c.email].filter(Boolean).join(' · ') ||
            'Contact',
          icon: Users,
          onSelect: () => {
            navigate({ section: 'contacts' });
            handleClose();
          },
        });
      }
    }

    for (const k of data.exportKnowledge) {
      const prodNames = (k.productIds || [])
        .map((pid) => productById.get(pid)?.name || '')
        .filter(Boolean)
        .join(' ');
      const cfText = (k.customFields || []).map((f) => `${f.label} ${f.value}`).join(' ');
      if (
        match(
          k.topic,
          k.title,
          k.summary,
          k.content,
          (k.tags || []).join(' '),
          prodNames,
          cfText,
        )
      ) {
        hits.push({
          id: k.id,
          group: 'Export Info',
          kind: 'Export Info',
          title: k.title,
          subtitle: `${k.topic} · ${k.summary}`,
          icon: Anchor,
          onSelect: () => {
            navigate({ section: 'export-knowledge' });
            handleClose();
          },
        });
      }
    }

    for (const t of data.tasks) {
      const prod = t.productId ? productById.get(t.productId) : undefined;
      if (match(t.title, t.description, t.status, t.priority, t.dueDate, prod?.name)) {
        hits.push({
          id: t.id,
          group: 'Task',
          kind: 'Task',
          title: t.title,
          subtitle: `${t.status}${prod ? ` · ${prod.name}` : ''}${t.dueDate ? ` · Due ${t.dueDate}` : ''}`,
          icon: CheckSquare,
          onSelect: () => {
            navigate({ section: 'tasks' });
            handleClose();
          },
        });
      }
    }

    const total = hits.length;
    if (total <= MAX_RESULTS) {
      if (!q) return { items: hits, total };
    }

    if (q) {
      const scoreTitle = (title: string) => {
        const lower = title.toLowerCase();
        if (lower === q) return 0;
        if (lower.startsWith(q)) return 1;
        if (lower.includes(q)) return 2;
        return 3;
      };
      const sorted = [...hits].sort((a, b) => scoreTitle(a.title) - scoreTitle(b.title));
      return { items: sorted.slice(0, MAX_RESULTS), total };
    }

    // For empty queries exceeding cap, interleave groups so all sections remain discoverable
    const buckets = new Map<string, SearchHit[]>();
    for (const hit of hits) {
      const arr = buckets.get(hit.group);
      if (arr) arr.push(hit);
      else buckets.set(hit.group, [hit]);
    }
    const balanced: SearchHit[] = [];
    const iterators = Array.from(buckets.values());
    let idx = 0;
    while (balanced.length < MAX_RESULTS) {
      let added = false;
      for (const bucket of iterators) {
        if (idx < bucket.length) {
          balanced.push(bucket[idx]);
          added = true;
          if (balanced.length >= MAX_RESULTS) break;
        }
      }
      if (!added) break;
      idx++;
    }
    return { items: balanced, total };
  }, [data, handleClose, navigate, open, openProduct, query]);

  const safeActiveIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1;

  useEffect(() => {
    if (!open || safeActiveIndex < 0) return;
    itemRefs.current[safeActiveIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, safeActiveIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowDown') {
        if (results.length > 0) {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % results.length);
        }
      } else if (e.key === 'ArrowUp') {
        if (results.length > 0) {
          e.preventDefault();
          setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        }
      } else if (e.key === 'Enter' && e.target === inputRef.current) {
        if (safeActiveIndex >= 0 && results[safeActiveIndex]) {
          e.preventDefault();
          results[safeActiveIndex].onSelect();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose, open, results, safeActiveIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:pt-16 bg-black/55 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global workspace search"
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-2.5 border-b" style={{ borderColor: 'var(--gd-border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
          <input
            ref={inputRef}
            autoFocus
            type="text"
            role="combobox"
            aria-label="Search workspace"
            aria-expanded={results.length > 0}
            aria-controls="global-search-results"
            aria-activedescendant={safeActiveIndex >= 0 ? `search-hit-${safeActiveIndex}` : undefined}
            placeholder="Search products, notes, canvas cards, financials, links, suppliers..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            className="flex-1 bg-transparent text-sm outline-none min-w-0"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close search"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80 shrink-0"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {totalMatches > 0 && (
          <div
            className="px-4 py-1.5 border-b flex items-center justify-between gap-2 text-[11px]"
            style={{
              borderColor: 'var(--gd-border)',
              backgroundColor: 'var(--gd-subtle)',
              color: 'var(--gd-muted)',
            }}
          >
            {totalMatches > MAX_RESULTS ? (
              <span
                className="px-2 py-0.5 rounded-md font-semibold"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                Showing top {MAX_RESULTS} of {totalMatches} matches
              </span>
            ) : (
              <span>
                {totalMatches} match{totalMatches === 1 ? '' : 'es'}
              </span>
            )}
            <span className="hidden sm:inline">↑↓ to select · Enter to open · Esc to close</span>
          </div>
        )}

        <div id="global-search-results" role="listbox" className="overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--gd-muted)' }}>
              No matching research found for "{query}".
            </div>
          ) : (
            results.map((hit, idx) => {
              const Icon = hit.icon;
              const isActive = idx === safeActiveIndex;
              return (
                <button
                  key={`${hit.group}-${hit.kind}-${hit.id}`}
                  id={`search-hit-${idx}`}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={hit.onSelect}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--gd-subtle)' : 'transparent',
                    border: isActive ? '1px solid var(--gd-border)' : '1px solid transparent',
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{hit.title}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--gd-muted)' }}>
                      {hit.subtitle}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 capitalize"
                    style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
                  >
                    {hit.kind}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
