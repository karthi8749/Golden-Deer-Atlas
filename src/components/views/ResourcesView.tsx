import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { SavedResource } from '../../types/workspace';
import { extractDomain, formatRelativeTime, normalizeUrl } from '../../utils/format';
import { ConfirmModal } from '../common/ConfirmModal';

function safeHttpUrl(url?: string): string | null {
  const trimmed = (url || '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export const ResourcesView: React.FC<{
  scopedProductId?: string;
  scopedCategoryId?: string;
}> = ({ scopedProductId, scopedCategoryId }) => {
  const { data, addResource, updateResource, deleteResource, notify } = useWorkspace();
  const [search, setSearch] = useState('');
  const [filterProduct, setFilterProduct] = useState<string>(scopedProductId || 'all');
  const [showAdd, setShowAdd] = useState(false);
  const [editingResource, setEditingResource] = useState<SavedResource | null>(null);

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState('Website');
  const [takeaway, setTakeaway] = useState('');
  const [productId, setProductId] = useState(scopedProductId || '');
  const [categoryId, setCategoryId] = useState(scopedCategoryId || '');
  const [tagsRaw, setTagsRaw] = useState('');
  const [deleting, setDeleting] = useState<SavedResource | null>(null);

  const activeFilterProd = scopedProductId || filterProduct;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.resources.filter((r) => {
      if (activeFilterProd !== 'all' && r.productId !== activeFilterProd) return false;
      if (scopedCategoryId && r.categoryId !== scopedCategoryId) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.url.toLowerCase().includes(q) ||
        r.domain.toLowerCase().includes(q) ||
        r.takeaway.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeFilterProd, data.resources, scopedCategoryId, search]);

  const effectiveProdId = scopedProductId || productId;
  const categoriesForProd = data.categories.filter((c) => c.productId === effectiveProdId);

  const resetForm = () => {
    setUrl('');
    setTitle('');
    setSourceType('Website');
    setTakeaway('');
    setProductId(scopedProductId || '');
    setCategoryId(scopedCategoryId || '');
    setTagsRaw('');
    setEditingResource(null);
    setShowAdd(false);
  };

  const openAddForm = () => {
    resetForm();
    setShowAdd(true);
  };

  const openEditForm = (res: SavedResource) => {
    setEditingResource(res);
    setUrl(res.url || '');
    setTitle(res.title || '');
    setSourceType(res.sourceType || 'Website');
    setTakeaway(res.takeaway || '');
    setProductId(scopedProductId || res.productId || '');
    setCategoryId(scopedCategoryId || res.categoryId || '');
    setTagsRaw((res.tags || []).join(', '));
    setShowAdd(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !url.trim()) return;

    const rawUrl = url.trim();
    if (rawUrl && /^[a-z][a-z0-9+.-]*:/i.test(rawUrl) && !/^https?:\/\//i.test(rawUrl)) {
      notify('Only http:// or https:// website URLs are allowed.', 'error');
      return;
    }

    const cleanUrl = rawUrl ? normalizeUrl(rawUrl) : '';
    const domain = cleanUrl ? extractDomain(cleanUrl) : '';
    const parsedTags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingResource) {
      updateResource(editingResource.id, {
        title: title.trim() || domain || cleanUrl,
        url: cleanUrl,
        domain,
        sourceType: sourceType.trim() || 'Website',
        takeaway: takeaway.trim(),
        productId: (scopedProductId || productId) || undefined,
        categoryId: (scopedCategoryId || categoryId) || undefined,
        tags: parsedTags,
      });
      notify('Saved link updated.', 'success');
    } else {
      addResource({
        url: cleanUrl,
        title,
        sourceType,
        takeaway,
        productId: (scopedProductId || productId) || undefined,
        categoryId: (scopedCategoryId || categoryId) || undefined,
        tags: parsedTags,
      });
      notify('Saved link to Resources.', 'success');
    }

    resetForm();
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">Saved Links</h2>
        <button
          type="button"
          data-tour="res-add"
          onClick={openAddForm}
          className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Web Link</span>
        </button>
      </div>

      {/* Filters */}
      <div data-tour="res-search" className="flex flex-wrap gap-2.5 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Filter saved links, domains, or takeaways"
            placeholder="Filter links, domains, or takeaways..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>
        {!scopedProductId && (
          <select
            aria-label="Filter saved links by product"
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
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

      {/* Inline Add / Edit Form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl p-4 sm:p-5 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">
              {editingResource ? 'Edit Web Link' : 'Add Web Link'}
            </span>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close web link form"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Website Name *</span>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Coir Board of India, Alibaba"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Website URL (optional)</span>
              <input
                type="text"
                placeholder="https://... (optional)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            {!scopedProductId && (
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Product</span>
                <select
                  value={productId}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    setCategoryId('');
                  }}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <option value="">General (All Business)</option>
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!scopedCategoryId && (
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Category (optional)</span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={!effectiveProdId || categoriesForProd.length === 0}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent disabled:opacity-50"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <option value="">Category (optional)</option>
                  {categoriesForProd.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Source Type</span>
              <input
                type="text"
                placeholder="e.g. Gov Portal, Supplier, Video"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Tags (comma-separated)</span>
              <input
                type="text"
                placeholder="e.g. customs, pricing, buyer"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Research Context / Takeaway</span>
            <textarea
              rows={2}
              placeholder="Context — what did you research or see on this website?"
              value={takeaway}
              onChange={(e) => setTakeaway(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 min-h-[40px] rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() && !url.trim()}
              className="px-4 py-2 min-h-[40px] rounded-xl font-semibold cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {editingResource ? 'Save Changes' : 'Add Web Link'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Link2 className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No saved links yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Save websites, export portals, supplier pages, or videos so you never forget where you found something.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {list.map((res) => {
            const prod = data.products.find((p) => p.id === res.productId);
            const cat = data.categories.find((c) => c.id === res.categoryId && c.productId === res.productId);
            const safeUrl = safeHttpUrl(res.url);

            return (
              <div
                key={res.id}
                className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {res.domain && (
                          <span
                            className="px-2 py-0.5 rounded-md font-medium"
                            style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
                          >
                            {res.domain}
                          </span>
                        )}
                        {res.sourceType && (
                          <span
                            className="px-2 py-0.5 rounded-md font-medium"
                            style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                          >
                            {res.sourceType}
                          </span>
                        )}
                        {prod && <span style={{ color: 'var(--gd-muted)' }}>· {prod.name}</span>}
                        {cat && <span style={{ color: 'var(--gd-muted)' }}>/ {cat.name}</span>}
                      </div>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline break-words"
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span>{res.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                        </a>
                      ) : (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold break-words">
                          <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                          <span>{res.title}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateResource(res.id, { reviewed: !res.reviewed })}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title={res.reviewed ? 'Marked reviewed' : 'Mark reviewed'}
                        aria-label={
                          res.reviewed
                            ? `Mark ${res.title} as unreviewed`
                            : `Mark ${res.title} as reviewed`
                        }
                      >
                        {res.reviewed ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--gd-success)' }} />
                        ) : (
                          <Circle className="w-4 h-4" style={{ color: 'var(--gd-muted)' }} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(res)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Edit link"
                        aria-label={`Edit ${res.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(res)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Delete link"
                        aria-label={`Delete ${res.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {res.takeaway && (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
                      {res.takeaway}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                  <div className="flex flex-wrap gap-1">
                    {res.tags.map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--gd-subtle)' }}>
                        #{t}
                      </span>
                    ))}
                  </div>
                  <span>Saved {formatRelativeTime(res.createdAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Saved Link?"
        message={`Remove "${deleting?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteResource(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
};
