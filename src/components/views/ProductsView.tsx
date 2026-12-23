import React, { useEffect, useMemo, useState } from 'react';
import { Archive, FileDown, FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Product } from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { NotesPdfExportModal } from '../common/NotesPdfExportModal';
import { ProductFormModal } from '../product/ProductFormModal';

export const ProductsView: React.FC = () => {
  const { data, openProduct, updateProduct, deleteProduct, notify } = useWorkspace();
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [pdfProduct, setPdfProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormOpen(false);
        setEditing(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formOpen]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (Boolean(p.archived) !== showArchived) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.targetCountries.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [data.products, search, showArchived]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">My Products</h2>

        <button
          type="button"
          data-tour="prod-add"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div data-tour="prod-search" className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Search products, countries, tags"
            placeholder="Search products, countries, tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border cursor-pointer"
          style={{
            backgroundColor: showArchived ? 'var(--gd-gold-soft)' : 'var(--gd-card)',
            borderColor: showArchived ? 'var(--gd-gold)' : 'var(--gd-border)',
            color: showArchived ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
          }}
        >
          <Archive className="w-3.5 h-3.5" />
          <span>{showArchived ? 'Showing Archived' : 'Show Archived'}</span>
        </button>
      </div>

      {/* Product Grid */}
      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <FolderKanban className="w-8 h-8 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">
            {showArchived
              ? search.trim()
                ? 'No archived products match your search'
                : 'No archived products'
              : search.trim()
                ? 'No products match your search'
                : 'No products added yet'}
          </div>
          <p style={{ color: 'var(--gd-muted)' }}>
            {showArchived
              ? search.trim()
                ? 'Try clearing your search filter.'
                : 'Archived product workspaces will appear here.'
              : search.trim()
                ? 'Try adjusting your search query or create a new product.'
                : 'Create your first product workspace to organize categories, notes, suppliers, and financials.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((prod, idx) => {
            const cover = prod.coverAssetId
              ? data.assets.find((a) => a.id === prod.coverAssetId)
              : undefined;
            const catCount = data.categories.filter((c) => c.productId === prod.id).length;
            const entryCount = data.entries.filter((e) => e.productId === prod.id).length;

            return (
              <article
                key={prod.id}
                className="gd-card rounded-2xl border overflow-hidden flex flex-col justify-between"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div>
                  {cover && (
                    <button
                      type="button"
                      onClick={() => openProduct(prod.id, 'categories')}
                      aria-label={`Open ${prod.name}`}
                      className="w-full block cursor-pointer border-b text-left"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <AssetPreview asset={cover} className="w-full aspect-video object-cover" />
                    </button>
                  )}

                  <div className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openProduct(prod.id, 'categories')}
                        className="text-base font-semibold text-left hover:underline cursor-pointer"
                      >
                        {prod.name}
                      </button>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0"
                        style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                      >
                        {prod.status || 'Exploring'}
                      </span>
                    </div>

                    {prod.description && (
                      <p className="line-clamp-2" style={{ color: 'var(--gd-muted)' }}>
                        {prod.description}
                      </p>
                    )}

                    <div style={{ color: 'var(--gd-muted)' }}>
                      {catCount} categories · {entryCount} entries · Updated {formatRelativeTime(prod.updatedAt)}
                    </div>
                  </div>
                </div>

                <div
                  className="px-4 py-2.5 border-t flex items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                >
                  <button
                    type="button"
                    data-tour={idx === 0 ? 'prod-open' : undefined}
                    onClick={() => openProduct(prod.id, 'categories')}
                    className="font-semibold cursor-pointer min-h-[44px] inline-flex items-center"
                    style={{ color: 'var(--gd-gold-strong)' }}
                  >
                    Open Workspace →
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={entryCount === 0}
                      onClick={() => setPdfProduct(prod)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      title={entryCount > 0 ? 'Download notes as PDF' : 'No notes to download'}
                      aria-label={`Download ${prod.name} notes as PDF`}
                    >
                      <FileDown className="w-4 h-4" style={{ color: '#C89B3C' }} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(prod);
                        setFormOpen(true);
                      }}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      title="Edit"
                      aria-label={`Edit ${prod.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateProduct(prod.id, { archived: !prod.archived });
                        notify(prod.archived ? 'Restored product.' : 'Archived product.', 'info');
                      }}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      title={prod.archived ? 'Restore' : 'Archive'}
                      aria-label={prod.archived ? `Restore ${prod.name}` : `Archive ${prod.name}`}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(prod)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      title="Delete"
                      aria-label={`Delete ${prod.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Edit ${editing.name}` : 'Add New Product Workspace'}
        >
          <ProductFormModal
            open={formOpen}
            editingProduct={editing}
            onClose={() => {
              setFormOpen(false);
              setEditing(null);
            }}
            onCreated={(p) => openProduct(p.id, 'categories')}
          />
        </div>
      )}

      {pdfProduct && (
        <NotesPdfExportModal
          open={Boolean(pdfProduct)}
          defaultHeading={pdfProduct.name}
          defaultSideHeading={pdfProduct.description || ''}
          entries={(() => {
            const catOrder = new Map(
              data.categories
                .filter((c) => c.productId === pdfProduct.id)
                .sort((a, b) => a.order - b.order)
                .map((c, i) => [c.id, i]),
            );
            return data.entries
              .filter((e) => e.productId === pdfProduct.id)
              .sort((a, b) => {
                const oa = a.categoryId ? (catOrder.get(a.categoryId) ?? 999) : 999;
                const ob = b.categoryId ? (catOrder.get(b.categoryId) ?? 999) : 999;
                if (oa !== ob) return oa - ob;
                return a.createdAt.localeCompare(b.createdAt);
              });
          })()}
          categoryNamesById={Object.fromEntries(
            data.categories
              .filter((c) => c.productId === pdfProduct.id)
              .map((c) => [c.id, c.name]),
          )}
          onClose={() => setPdfProduct(null)}
        />
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete "${deleting?.name}"?`}
        message="This removes the product and all categories, notes, links, images, and cost sheets inside it."
        confirmLabel="Delete Forever"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteProduct(deleting.id);
          setDeleting(null);
          notify('Product deleted.', 'info');
        }}
      />
    </div>
  );
};
