import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderPlus,
  History,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  CategoryCompletionState,
  Product,
  ResearchCategory,
  ResearchEntry,
} from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { DiffCompareModal } from './DiffCompareModal';
import { ResearchBoxEditor } from './ResearchBoxEditor';

const SUGGESTED_CATEGORIES = [
  'Product Analysis',
  'Market Research',
  'Supplier Research',
  'Competitor Analysis',
  'Financial Analysis',
];

const STATE_LABELS: Record<CategoryCompletionState, { label: string; bg: string; color: string }> = {
  not_started: { label: 'Not Started', bg: 'var(--gd-subtle)', color: 'var(--gd-muted)' },
  in_progress: { label: 'In Progress', bg: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' },
  completed: { label: 'Completed', bg: 'rgba(21,128,61,0.14)', color: 'var(--gd-success)' },
};

export const CategoriesSection: React.FC<{
  product: Product;
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
  onQuickCaptureForCategory: (tab: 'note' | 'link' | 'image' | 'doc', categoryId?: string) => void;
}> = ({ product, selectedCategoryId, onSelectCategory, onQuickCaptureForCategory }) => {
  const {
    data,
    addCategory,
    updateCategory,
    deleteCategory,
    deleteEntry,
    saveEntrySnapshot,
    notify,
  } = useWorkspace();

  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<ResearchCategory | null>(null);
  const [deletingCat, setDeletingCat] = useState<ResearchCategory | null>(null);

  const [boxEditorOpen, setBoxEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ResearchEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<ResearchEntry | null>(null);
  const [diffEntry, setDiffEntry] = useState<ResearchEntry | null>(null);

  const categories = data.categories
    .filter((c) => c.productId === product.id)
    .sort((a, b) => a.order - b.order);

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);
  const uncategorizedEntries = data.entries.filter(
    (e) => e.productId === product.id && !e.categoryId,
  );

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    if (editingCat) {
      updateCategory(editingCat.id, {
        name: newCatName.trim(),
        description: newCatDesc.trim(),
      });
      notify('Category updated.', 'success');
    } else {
      const created = addCategory(product.id, newCatName.trim(), newCatDesc.trim());
      notify(`Created "${created.name}".`, 'success');
      onSelectCategory(created.id);
    }
    setNewCatName('');
    setNewCatDesc('');
    setEditingCat(null);
    setShowNewCat(false);
  };

  // --- DRILLED-IN VIEW: INSIDE A SELECTED CATEGORY ---
  if (selectedCategory) {
    const catEntries = data.entries.filter(
      (e) => e.productId === product.id && e.categoryId === selectedCategory.id,
    );
    const catLinks = data.resources.filter(
      (r) => r.productId === product.id && r.categoryId === selectedCategory.id,
    );
    const catAssets = data.assets.filter(
      (a) => a.productId === product.id && a.categoryId === selectedCategory.id,
    );

    return (
      <div className="space-y-5">
        {/* Clean Category Header */}
        <div
          className="rounded-2xl p-4 sm:p-5 border space-y-4"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelectCategory(undefined)}
              className="flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--gd-muted)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Categories in {product.name}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={selectedCategory.completionState}
                onChange={(e) =>
                  updateCategory(selectedCategory.id, {
                    completionState: e.target.value as CategoryCompletionState,
                  })
                }
                className="px-2.5 py-1.5 rounded-xl border bg-transparent font-medium cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setEditingCat(selectedCategory);
                  setNewCatName(selectedCategory.name);
                  setNewCatDesc(selectedCategory.description);
                  setShowNewCat(true);
                }}
                className="p-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
                title="Edit Category"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeletingCat(selectedCategory)}
                className="p-2 rounded-xl border cursor-pointer hover:text-red-500"
                style={{ borderColor: 'var(--gd-border)' }}
                title="Delete Category"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-semibold">{selectedCategory.name}</h2>
              {selectedCategory.description && (
                <p className="text-xs sm:text-sm" style={{ color: 'var(--gd-muted)' }}>
                  {selectedCategory.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setBoxEditorOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Research Box</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickCaptureForCategory('link', selectedCategory.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickCaptureForCategory('image', selectedCategory.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Add Image</span>
              </button>
            </div>
          </div>
        </div>

        {/* Research Boxes inside Selected Category */}
        {catEntries.length === 0 ? (
          <div
            className="rounded-2xl p-8 border border-dashed text-center space-y-3"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
          >
            <div className="text-sm font-semibold">No research entries in "{selectedCategory.name}" yet</div>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--gd-muted)' }}>
              Add a flexible Research Box with your own custom fields, notes, decision rationale, saved links, and images.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setBoxEditorOpen(true);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              + Add First Research Box
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {catEntries.map((entry) => {
              const attachedLinks = data.resources.filter((r) => entry.linkedResourceIds.includes(r.id));
              const attachedAssets = data.assets.filter((a) => entry.linkedAssetIds.includes(a.id));

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl p-4 sm:p-5 border flex flex-col justify-between gap-4"
                  style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span
                          className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium capitalize"
                          style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                        >
                          {entry.entryType === 'box' ? 'Research Box' : entry.entryType}
                        </span>
                        <h3 className="text-sm sm:text-base font-semibold">{entry.title}</h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => saveEntrySnapshot(entry.id)}
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                          style={{ borderColor: 'var(--gd-border)' }}
                          title="Save snapshot for Old vs New comparison"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntry(entry);
                            setBoxEditorOpen(true);
                          }}
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                          style={{ borderColor: 'var(--gd-border)' }}
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEntry(entry)}
                          className="p-1.5 rounded-lg border cursor-pointer hover:text-red-500"
                          style={{ borderColor: 'var(--gd-border)' }}
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {entry.content && (
                      <p className="text-xs sm:text-sm whitespace-pre-line leading-relaxed" style={{ color: 'var(--gd-text)' }}>
                        {entry.content}
                      </p>
                    )}

                    {entry.decisionRationale && (
                      <div
                        className="rounded-xl p-3 text-xs border"
                        style={{ backgroundColor: 'var(--gd-gold-soft)', borderColor: 'var(--gd-gold)' }}
                      >
                        <strong>Why I decided this:</strong> {entry.decisionRationale}
                      </div>
                    )}

                    {/* User-defined custom key-value table */}
                    {entry.customFields.length > 0 && (
                      <div
                        className="rounded-xl border divide-y overflow-hidden text-xs"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                      >
                        {entry.customFields.map((cf) => (
                          <div key={cf.id} className="px-3 py-2 flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--gd-muted)' }}>{cf.label}</span>
                            <span className="font-semibold text-right">{cf.value}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Attached Links */}
                    {attachedLinks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {attachedLinks.map((lnk) => (
                          <a
                            key={lnk.id}
                            href={lnk.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs hover:underline"
                            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                          >
                            <ExternalLink className="w-3 h-3" style={{ color: 'var(--gd-gold-strong)' }} />
                            <span className="truncate max-w-[200px]">{lnk.title}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Attached Images */}
                    {attachedAssets.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {attachedAssets.map((ast) => (
                          <div
                            key={ast.id}
                            className="rounded-xl overflow-hidden border"
                            style={{ borderColor: 'var(--gd-border)' }}
                          >
                            <AssetPreview asset={ast} className="w-full h-24 object-cover" />
                            <div className="px-2 py-1 text-[11px] truncate">{ast.title}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div
                    className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                  >
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Updated {formatRelativeTime(entry.updatedAt)}</span>
                      {entry.revisions.length > 0 && <span>· {entry.revisions.length} versions</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiffEntry(entry)}
                      className="flex items-center gap-1 font-semibold cursor-pointer"
                      style={{ color: 'var(--gd-gold-strong)' }}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Compare Old vs New</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Category-specific Saved Links & Media Summary */}
        {(catLinks.length > 0 || catAssets.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {catLinks.length > 0 && (
              <div
                className="rounded-2xl p-4 border space-y-2.5"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="text-sm font-semibold">Saved Links in {selectedCategory.name}</div>
                <div className="space-y-2 text-xs">
                  {catLinks.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block p-2.5 rounded-xl border hover:opacity-90"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2 font-medium">
                        <span className="truncate">{lnk.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                      </div>
                      {lnk.takeaway && (
                        <div className="mt-1" style={{ color: 'var(--gd-muted)' }}>
                          {lnk.takeaway}
                        </div>
                      )}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {catAssets.length > 0 && (
              <div
                className="rounded-2xl p-4 border space-y-2.5"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="text-sm font-semibold">Images &amp; Docs in {selectedCategory.name}</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {catAssets.map((ast) => (
                    <div
                      key={ast.id}
                      className="rounded-xl overflow-hidden border"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <AssetPreview asset={ast} className="w-full h-28 object-cover" />
                      <div className="p-2 text-xs truncate font-medium">{ast.title}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modals */}
        <ResearchBoxEditor
          open={boxEditorOpen}
          productId={product.id}
          categoryId={selectedCategory.id}
          editingEntry={editingEntry}
          onClose={() => {
            setBoxEditorOpen(false);
            setEditingEntry(null);
          }}
        />
        <DiffCompareModal open={Boolean(diffEntry)} entry={diffEntry} onClose={() => setDiffEntry(null)} />
        <ConfirmModal
          open={Boolean(deletingEntry)}
          title="Delete Research Box?"
          message={`Delete "${deletingEntry?.title}"? This cannot be undone.`}
          confirmLabel="Delete"
          onCancel={() => setDeletingEntry(null)}
          onConfirm={() => {
            if (deletingEntry) deleteEntry(deletingEntry.id);
            setDeletingEntry(null);
          }}
        />
        <ConfirmModal
          open={Boolean(deletingCat)}
          title="Delete Category?"
          message={`Delete "${deletingCat?.name}"? Entries inside will be kept as uncategorized under ${product.name}.`}
          confirmLabel="Delete Category"
          onCancel={() => setDeletingCat(null)}
          onConfirm={() => {
            if (deletingCat) deleteCategory(deletingCat.id);
            setDeletingCat(null);
            onSelectCategory(undefined);
          }}
        />
      </div>
    );
  }

  // --- CATEGORY LIST VIEW INSIDE PRODUCT ---
  return (
    <div className="space-y-5">
      {/* Header + Add Category */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">Research Categories in {product.name}</h2>
          <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
            Select a category to view or add research data, or create your own categories from scratch.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCat(null);
            setNewCatName('');
            setNewCatDesc('');
            setShowNewCat(true);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <FolderPlus className="w-4 h-4" />
          <span>+ New Category</span>
        </button>
      </div>

      {/* Inline Add/Edit Category Form */}
      {showNewCat && (
        <form
          onSubmit={handleCreateCategory}
          className="rounded-2xl p-4 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="font-semibold text-sm">
            {editingCat ? `Edit "${editingCat.name}"` : `Add Category to ${product.name}`}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              autoFocus
              placeholder="Category name (e.g. Supplier Research, Quality Lab Tests...)"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <input
              type="text"
              placeholder="Short description (optional)"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowNewCat(false);
                setEditingCat(null);
              }}
              className="px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {editingCat ? 'Update' : 'Create Category'}
            </button>
          </div>
        </form>
      )}

      {/* Optional Category Suggestions (Only uncreated ones, never forced!) */}
      {SUGGESTED_CATEGORIES.some((s) => !categories.some((c) => c.name.toLowerCase() === s.toLowerCase())) && (
        <div
          className="rounded-xl p-3 border flex flex-wrap items-center gap-2 text-xs"
          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
        >
          <span style={{ color: 'var(--gd-muted)' }}>
            Optional suggestions (click only if you want to add):
          </span>
          {SUGGESTED_CATEGORIES.filter(
            (s) => !categories.some((c) => c.name.toLowerCase() === s.toLowerCase()),
          ).map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => {
                const created = addCategory(product.id, sug);
                notify(`Added "${created.name}".`, 'success');
              }}
              className="px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              + {sug}
            </button>
          ))}
        </div>
      )}

      {/* Category Cards Grid */}
      {categories.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2"
          style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
        >
          <div className="text-sm font-semibold">No categories created yet for {product.name}</div>
          <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--gd-muted)' }}>
            Golden Deer Atlas never forces default templates. Click <strong>+ New Category</strong> above to create your own structure, or pick an optional suggestion chip.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const entryCount = data.entries.filter((e) => e.categoryId === cat.id).length;
            const linkCount = data.resources.filter((r) => r.categoryId === cat.id).length;
            const assetCount = data.assets.filter((a) => a.categoryId === cat.id).length;
            const badge = STATE_LABELS[cat.completionState];

            return (
              <div
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className="rounded-2xl p-4 sm:p-5 border cursor-pointer transition-all hover:shadow-md flex flex-col justify-between gap-4"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {cat.completionState === 'completed' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Circle className="w-3 h-3" />
                      )}
                      {badge.label}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                      {formatRelativeTime(cat.updatedAt)}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold">{cat.name}</h3>
                  {cat.description && (
                    <p className="text-xs line-clamp-2" style={{ color: 'var(--gd-muted)' }}>
                      {cat.description}
                    </p>
                  )}
                </div>

                <div
                  className="pt-3 border-t flex items-center justify-between text-xs"
                  style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                >
                  <span>
                    {entryCount} {entryCount === 1 ? 'entry' : 'entries'} · {linkCount} links · {assetCount} files
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                    Open →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Uncategorized Notes/Boxes under Product */}
      {uncategorizedEntries.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Bookmark className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
              <span>General Notes in {product.name} (not inside a category)</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setBoxEditorOpen(true);
              }}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--gd-gold-strong)' }}
            >
              + Add General Note
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {uncategorizedEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl p-4 border flex items-start justify-between gap-3"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{entry.title}</div>
                  <p className="text-xs line-clamp-2" style={{ color: 'var(--gd-muted)' }}>
                    {entry.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingEntry(entry);
                    setBoxEditorOpen(true);
                  }}
                  className="p-1.5 rounded-lg border shrink-0 cursor-pointer"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <ResearchBoxEditor
        open={boxEditorOpen}
        productId={product.id}
        editingEntry={editingEntry}
        onClose={() => {
          setBoxEditorOpen(false);
          setEditingEntry(null);
        }}
      />
    </div>
  );
};
