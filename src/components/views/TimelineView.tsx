import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Clock, Search } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ResearchEntry } from '../../types/workspace';
import { formatDateTime } from '../../utils/format';
import { DiffCompareModal } from '../product/DiffCompareModal';

export const TimelineView: React.FC<{
  scopedProductId?: string;
  scopedCategoryId?: string;
}> = ({ scopedProductId, scopedCategoryId }) => {
  const { data, openProduct } = useWorkspace();
  const [productFilter, setProductFilter] = useState<string>(scopedProductId || 'all');
  const [search, setSearch] = useState('');
  const [diffEntry, setDiffEntry] = useState<ResearchEntry | null>(null);

  const activeProd = scopedProductId || productFilter;

  const events = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.timeline.filter((ev) => {
      if (activeProd !== 'all' && ev.productId !== activeProd) return false;
      if (scopedCategoryId && ev.categoryId !== scopedCategoryId) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        (ev.detail || '').toLowerCase().includes(q)
      );
    });
  }, [activeProd, data.timeline, scopedCategoryId, search]);

  return (
    <div className="space-y-4">
      <h2 className="text-base sm:text-lg font-semibold">Research Timeline</h2>

      <div data-tour="tl-search" className="flex flex-wrap gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Filter timeline events"
            placeholder="Filter timeline events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>

        {!scopedProductId && (
          <select
            aria-label="Filter timeline by product"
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
      </div>

      {events.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Clock className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No timeline history yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Every research box, decision, revision snapshot, link, and image you add builds your timeline automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const prod = data.products.find((p) => p.id === ev.productId);
            const validEventCatId =
              prod &&
              ev.categoryId &&
              data.categories.some((c) => c.id === ev.categoryId && c.productId === prod.id)
                ? ev.categoryId
                : undefined;

            const relatedEntry =
              ev.entityType === 'entry' || ev.entityType === 'revision'
                ? data.entries.find((e) => e.id === ev.entityId)
                : undefined;
            const relatedEntryCatId =
              relatedEntry?.productId &&
              relatedEntry.categoryId &&
              data.categories.some(
                (c) => c.id === relatedEntry.categoryId && c.productId === relatedEntry.productId,
              )
                ? relatedEntry.categoryId
                : undefined;

            return (
              <div
                key={ev.id}
                className="rounded-2xl p-4 border flex flex-wrap items-start justify-between gap-3 text-xs"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md font-semibold"
                      style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                    >
                      {ev.action}
                    </span>
                    {prod && (
                      <button
                        type="button"
                        onClick={() => openProduct(prod.id, 'categories', validEventCatId)}
                        className="font-medium hover:underline cursor-pointer"
                        style={{ color: 'var(--gd-muted)' }}
                      >
                        {prod.name}
                      </button>
                    )}
                    <span style={{ color: 'var(--gd-muted)' }}>{formatDateTime(ev.timestamp)}</span>
                  </div>
                  <div className="text-sm font-semibold">{ev.title}</div>
                  {ev.detail && <p style={{ color: 'var(--gd-muted)' }}>{ev.detail}</p>}
                </div>

                {relatedEntry && (
                  <div className="flex items-center gap-2 shrink-0">
                    {relatedEntry.revisions.length > 0 && (
                      <button
                        type="button"
                        data-tour="tl-compare"
                        onClick={() => setDiffEntry(relatedEntry)}
                        className="flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl border font-medium cursor-pointer"
                        style={{ borderColor: 'var(--gd-gold)', color: 'var(--gd-gold-strong)' }}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Compare Old vs New</span>
                      </button>
                    )}
                    {relatedEntry.productId &&
                      data.products.some((p) => p.id === relatedEntry.productId) && (
                        <button
                          type="button"
                          onClick={() =>
                            openProduct(
                              relatedEntry.productId!,
                              relatedEntryCatId ? 'categories' : 'notes',
                              relatedEntryCatId,
                              relatedEntry.id,
                            )
                          }
                          className="px-3 py-2 min-h-[40px] rounded-xl border cursor-pointer"
                          style={{ borderColor: 'var(--gd-border)' }}
                        >
                          Open
                        </button>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <DiffCompareModal open={Boolean(diffEntry)} entry={diffEntry} onClose={() => setDiffEntry(null)} />
    </div>
  );
};
