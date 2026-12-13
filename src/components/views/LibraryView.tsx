import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, ExternalLink, Globe, Plus, Search } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ResearchEntry } from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { DiffCompareModal } from '../product/DiffCompareModal';
import { ResearchBoxEditor } from '../product/ResearchBoxEditor';

export const LibraryView: React.FC<{ scopedProductId?: string }> = ({ scopedProductId }) => {
  const { data, openProduct } = useWorkspace();
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState<string>(scopedProductId || 'all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ResearchEntry | null>(null);
  const [diffEntry, setDiffEntry] = useState<ResearchEntry | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [pairDiffOpen, setPairDiffOpen] = useState(false);

  const activeProd = scopedProductId || productFilter;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.entries.filter((e) => {
      if (activeProd !== 'all' && e.productId !== activeProd) return false;
      if (typeFilter !== 'all' && e.entryType !== typeFilter) return false;
      if (!q) return true;
      const cf = e.customFields.map((f) => `${f.label} ${f.value}`).join(' ');
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.decisionRationale || '').toLowerCase().includes(q) ||
        cf.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeProd, data.entries, search, typeFilter]);

  const togglePair = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const pairEntries: [ResearchEntry, ResearchEntry] | null = (() => {
    if (selectedForCompare.length !== 2) return null;
    const a = data.entries.find((e) => e.id === selectedForCompare[0]);
    const b = data.entries.find((e) => e.id === selectedForCompare[1]);
    return a && b ? [a, b] : null;
  })();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">
          {scopedProductId ? 'Notes' : 'Research Library'}
        </h2>

        <div className="flex items-center gap-2 text-xs shrink-0">
          {pairEntries && (
            <button
              type="button"
              onClick={() => setPairDiffOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--gd-gold)', backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Compare (2)</span>
            </button>
          )}
          <button
            type="button"
            data-tour="lib-add"
            onClick={() => {
              setEditingEntry(null);
              setEditorOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Note</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div data-tour="lib-search" className="flex flex-wrap gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            placeholder="Search notes, custom fields, rationales..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>

        {!scopedProductId && (
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <option value="all">All Products</option>
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <option value="all">All Types</option>
          <option value="box">Research Boxes</option>
          <option value="note">Notes</option>
          <option value="finding">Findings</option>
          <option value="decision">Decisions</option>
          <option value="question">Questions</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <BookOpen className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No research entries found</div>
          <p style={{ color: 'var(--gd-muted)' }}>Create a research note or box above to build your searchable knowledge base.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((e, idx) => {
            const prod = data.products.find((p) => p.id === e.productId);
            const cat = data.categories.find((c) => c.id === e.categoryId);
            const checkedForPair = selectedForCompare.includes(e.id);
            const attachedResources = data.resources.filter((r) => e.linkedResourceIds.includes(r.id));
            return (
              <div
                key={e.id}
                className="rounded-2xl p-4 border space-y-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--gd-card)',
                  borderColor: checkedForPair ? 'var(--gd-gold)' : 'var(--gd-border)',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-md font-medium capitalize"
                        style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                      >
                        {e.entryType}
                      </span>
                      {prod && <span style={{ color: 'var(--gd-muted)' }}>{prod.name}</span>}
                      {cat && <span style={{ color: 'var(--gd-muted)' }}>/ {cat.name}</span>}
                      <span style={{ color: 'var(--gd-muted)' }}>· {formatRelativeTime(e.updatedAt)}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold">{e.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      data-tour={idx === 0 ? 'lib-compare-check' : undefined}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <input
                        type="checkbox"
                        checked={checkedForPair}
                        onChange={() => togglePair(e.id)}
                      />
                      <span>Select to Compare</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setDiffEntry(e)}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      History ({e.revisions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(e);
                        setEditorOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      Edit
                    </button>
                    {e.productId && (
                      <button
                        type="button"
                        onClick={() => openProduct(e.productId!, 'categories', e.categoryId, e.id)}
                        className="px-2.5 py-1 rounded-lg font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-gold-strong)' }}
                      >
                        Open
                      </button>
                    )}
                  </div>
                </div>

                {e.content && (
                  <p className="line-clamp-3 whitespace-pre-line" style={{ color: 'var(--gd-muted)' }}>
                    {e.content}
                  </p>
                )}

                {attachedResources.length > 0 && (
                  <div className="space-y-1.5">
                    {attachedResources.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-xl px-3 py-2 border space-y-0.5"
                        style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {res.url ? (
                            <a
                              href={res.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 font-semibold hover:underline min-w-0"
                              style={{ color: 'var(--gd-gold-strong)' }}
                            >
                              <Globe className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{res.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                            </a>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1.5 font-semibold min-w-0"
                              style={{ color: 'var(--gd-gold-strong)' }}
                            >
                              <Globe className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{res.title}</span>
                            </span>
                          )}
                          {res.domain && (
                            <span className="text-[11px] shrink-0" style={{ color: 'var(--gd-muted)' }}>
                              {res.domain}
                            </span>
                          )}
                        </div>
                        {res.takeaway && (
                          <p className="leading-snug" style={{ color: 'var(--gd-muted)' }}>
                            {res.takeaway}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {e.customFields.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {e.customFields.map((cf) => (
                      <span
                        key={cf.id}
                        className="px-2 py-0.5 rounded-md border"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                      >
                        {cf.label}: <strong>{cf.value}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ResearchBoxEditor
        open={editorOpen}
        productId={scopedProductId}
        editingEntry={editingEntry}
        onClose={() => {
          setEditorOpen(false);
          setEditingEntry(null);
        }}
      />
      <DiffCompareModal open={Boolean(diffEntry)} entry={diffEntry} onClose={() => setDiffEntry(null)} />
      <DiffCompareModal
        open={pairDiffOpen && Boolean(pairEntries)}
        compareEntries={pairEntries}
        onClose={() => setPairDiffOpen(false)}
      />
    </div>
  );
};
