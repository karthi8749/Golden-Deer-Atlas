import React, { useMemo, useState } from 'react';
import {
  Anchor,
  BookOpen,
  CheckSquare,
  FolderKanban,
  Image as ImageIcon,
  Link2,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

interface SearchHit {
  id: string;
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

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];

    const match = (...parts: Array<string | undefined>) =>
      !q || parts.some((p) => (p || '').toLowerCase().includes(q));

    for (const p of data.products) {
      if (match(p.name, p.description, p.status, p.tags.join(' '), p.targetCountries.join(' '))) {
        hits.push({
          id: p.id,
          kind: 'Product',
          title: p.name,
          subtitle: p.description || p.status,
          icon: FolderKanban,
          onSelect: () => {
            openProduct(p.id, 'categories');
            onClose();
          },
        });
      }
    }

    for (const c of data.categories) {
      const prod = data.products.find((p) => p.id === c.productId);
      if (match(c.name, c.description, prod?.name)) {
        hits.push({
          id: c.id,
          kind: 'Category',
          title: c.name,
          subtitle: `${prod?.name || 'Product'} · ${c.description || 'Research category'}`,
          icon: FolderKanban,
          onSelect: () => {
            if (prod) openProduct(prod.id, 'categories', c.id);
            onClose();
          },
        });
      }
    }

    for (const e of data.entries) {
      const prod = data.products.find((p) => p.id === e.productId);
      const cfText = e.customFields.map((f) => `${f.label} ${f.value}`).join(' ');
      if (match(e.title, e.content, e.decisionRationale, cfText, e.tags.join(' '), prod?.name)) {
        hits.push({
          id: e.id,
          kind: e.entryType === 'decision' ? 'Decision' : 'Research',
          title: e.title,
          subtitle: `${prod?.name || 'General'} · ${e.content.slice(0, 80)}`,
          icon: BookOpen,
          onSelect: () => {
            if (e.productId) {
              openProduct(e.productId, 'categories', e.categoryId, e.id);
            } else {
              navigate({ section: 'library' });
            }
            onClose();
          },
        });
      }
    }

    for (const r of data.resources) {
      const prod = data.products.find((p) => p.id === r.productId);
      if (match(r.title, r.url, r.domain, r.takeaway, r.tags.join(' '))) {
        hits.push({
          id: r.id,
          kind: 'Link',
          title: r.title,
          subtitle: `${r.domain}${prod ? ` · ${prod.name}` : ''}${r.takeaway ? ` — ${r.takeaway.slice(0, 60)}` : ''}`,
          icon: Link2,
          onSelect: () => {
            if (r.productId) openProduct(r.productId, 'resources');
            else navigate({ section: 'resources' });
            onClose();
          },
        });
      }
    }

    for (const a of data.assets) {
      const prod = data.products.find((p) => p.id === a.productId);
      if (match(a.title, a.filename, a.caption, a.tags.join(' '))) {
        hits.push({
          id: a.id,
          kind: a.kind === 'image' ? 'Image' : 'Document',
          title: a.title,
          subtitle: `${a.filename}${prod ? ` · ${prod.name}` : ''}`,
          icon: ImageIcon,
          onSelect: () => {
            if (a.productId) openProduct(a.productId, 'media');
            else navigate({ section: 'visuals' });
            onClose();
          },
        });
      }
    }

    for (const c of data.contacts) {
      if (match(c.name, c.company, c.country, c.location, c.notes)) {
        hits.push({
          id: c.id,
          kind: c.role,
          title: c.name,
          subtitle: [c.company, c.country, c.location].filter(Boolean).join(' · ') || 'Contact',
          icon: Users,
          onSelect: () => {
            navigate({ section: 'contacts' });
            onClose();
          },
        });
      }
    }

    for (const k of data.exportKnowledge) {
      if (match(k.topic, k.title, k.summary, k.content, k.tags.join(' '))) {
        hits.push({
          id: k.id,
          kind: 'Export Info',
          title: k.title,
          subtitle: `${k.topic} · ${k.summary}`,
          icon: Anchor,
          onSelect: () => {
            navigate({ section: 'export-knowledge' });
            onClose();
          },
        });
      }
    }

    for (const t of data.tasks) {
      if (match(t.title, t.description)) {
        hits.push({
          id: t.id,
          kind: 'Task',
          title: t.title,
          subtitle: t.status,
          icon: CheckSquare,
          onSelect: () => {
            navigate({ section: 'tasks' });
            onClose();
          },
        });
      }
    }

    return hits.slice(0, 30);
  }, [data, navigate, onClose, openProduct, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:pt-16 bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--gd-border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
          <input
            autoFocus
            type="text"
            placeholder="Search products, categories, notes, custom fields, links, suppliers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={onClose} className="p-1 rounded-lg cursor-pointer" style={{ color: 'var(--gd-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--gd-muted)' }}>
              No matching research found for "{query}".
            </div>
          ) : (
            results.map((hit) => {
              const Icon = hit.icon;
              return (
                <button
                  key={`${hit.kind}-${hit.id}`}
                  type="button"
                  onClick={hit.onSelect}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:opacity-90 cursor-pointer transition-colors"
                  style={{ backgroundColor: 'transparent' }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--gd-subtle)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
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
