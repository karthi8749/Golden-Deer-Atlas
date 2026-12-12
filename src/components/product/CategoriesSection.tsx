import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  Clock,
  FolderPlus,
  History,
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
import { ResourcesView } from '../views/ResourcesView';
import { TimelineView } from '../views/TimelineView';
import { VisualLibraryView } from '../views/VisualLibraryView';
import { DiffCompareModal } from './DiffCompareModal';
import { ResearchBoxEditor } from './ResearchBoxEditor';
import { VisualCanvas } from './VisualCanvas';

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

type CategoryInnerTab = 'canvas' | 'notes' | 'media' | 'timeline';

export const CategoriesSection: React.FC<{
  product: Product;
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
}> = ({ product, selectedCategoryId, onSelectCategory }) => {
  const {
    data,
    addCategory,
    updateCategory,
    deleteCategory,
    deleteEntry,
    saveEntrySnapshot,
    notify,
  } = useWorkspace();

  const [catTab, setCatTab] = useState<CategoryInnerTab>('canvas');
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

  // --- INSIDE A CATEGORY: Visual Canvas (Main!) · Notes · Links & Files · Timeline ---
  if (selectedCategory) {
    const catEntries = data.entries.filter(
      (e) => e.productId === product.id && e.categoryId === selectedCategory.id,
    );

    const tabs: Array<{ id: CategoryInnerTab; label: string }> = [
      { id: 'canvas', label: 'Visual Canvas' },
      { id: 'notes', label: `Notes (${catEntries.length})` },
      { id: 'media', label: 'Links & Files' },
      { id: 'timeline', label: 'Timeline' },
    ];

    return (
      <div className="space-y-4">
        {/* Clean Minimal Category Bar (NO bulky container box) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectCategory(undefined)}
              className="flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--gd-muted)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Categories in {product.name}</span>
            </button>
            <h2 className="text-lg sm:text-xl font-semibold truncate">{selectedCategory.name}</h2>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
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

        {/* Inline Edit Category Form if open */}
        {showNewCat && editingCat && (
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl p-4 border space-y-3 text-xs"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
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
                Save
              </button>
            </div>
          </form>
        )}

        {/* Minimal Sub-Tabs Directly Inside Category */}
        <div
          className="flex items-center gap-1.5 border-b pb-2 overflow-x-auto"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          {tabs.map((t) => {
            const active = catTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCatTab(t.id)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? '#C89B3C' : 'transparent',
                  color: active ? '#0F1D36' : 'var(--gd-muted)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* 1. VISUAL CANVAS (MAIN!) */}
        {catTab === 'canvas' && (
          <VisualCanvas product={product} categoryId={selectedCategory.id} />
        )}

        {/* 2. NOTES & CUSTOM FIELDS */}
        {catTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Structured notes, custom fields, and decision rationale for {selectedCategory.name}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setBoxEditorOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Note</span>
              </button>
            </div>

            {catEntries.length === 0 ? (
              <div
                className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              >
                <div className="text-sm font-semibold">No notes in "{selectedCategory.name}" yet</div>
                <p style={{ color: 'var(--gd-muted)' }}>
                  Add a note with custom fields or switch to Visual Canvas to sketch &amp; drop cards directly.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {catEntries.map((entry) => {
                  const attachedAssets = data.assets.filter((a) => entry.linkedAssetIds.includes(a.id));
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
                      style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium capitalize"
                              style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                            >
                              {entry.entryType === 'box' ? 'Research' : entry.entryType}
                            </span>
                            <h3 className="text-sm sm:text-base font-semibold mt-1">{entry.title}</h3>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => saveEntrySnapshot(entry.id)}
                              className="p-1.5 rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--gd-border)' }}
                              title="Save snapshot"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEntry(entry);
                                setBoxEditorOpen(true);
                              }}
                              className="p-1.5 rounded-lg border cursor-pointer"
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
                          <p className="text-xs sm:text-sm whitespace-pre-line leading-relaxed">
                            {entry.content}
                          </p>
                        )}

                        {entry.decisionRationale && (
                          <div
                            className="rounded-xl p-2.5 text-xs border"
                            style={{ backgroundColor: 'var(--gd-gold-soft)', borderColor: 'var(--gd-gold)' }}
                          >
                            <strong>Why:</strong> {entry.decisionRationale}
                          </div>
                        )}

                        {entry.customFields.length > 0 && (
                          <div
                            className="rounded-xl border divide-y overflow-hidden text-xs"
                            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                          >
                            {entry.customFields.map((cf) => (
                              <div key={cf.id} className="px-3 py-1.5 flex justify-between gap-2">
                                <span style={{ color: 'var(--gd-muted)' }}>{cf.label}</span>
                                <span className="font-semibold">{cf.value}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {attachedAssets.length > 0 && (
                          <div className="grid grid-cols-2 gap-2">
                            {attachedAssets.map((ast) => (
                              <div
                                key={ast.id}
                                className="rounded-xl overflow-hidden border"
                                style={{ borderColor: 'var(--gd-border)' }}
                              >
                                <AssetPreview asset={ast} className="w-full h-20 object-cover" />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        className="pt-2.5 border-t flex items-center justify-between text-xs"
                        style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                      >
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatRelativeTime(entry.updatedAt)}
                        </span>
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
          </div>
        )}

        {/* 3. LINKS & FILES */}
        {catTab === 'media' && (
          <div className="space-y-6">
            <ResourcesView scopedProductId={product.id} scopedCategoryId={selectedCategory.id} />
            <div className="border-t pt-5" style={{ borderColor: 'var(--gd-border)' }}>
              <VisualLibraryView scopedProductId={product.id} scopedCategoryId={selectedCategory.id} />
            </div>
          </div>
        )}

        {/* 4. TIMELINE */}
        {catTab === 'timeline' && (
          <TimelineView scopedProductId={product.id} scopedCategoryId={selectedCategory.id} />
        )}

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
          title="Delete Note?"
          message={`Delete "${deletingEntry?.title}"?`}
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
          message={`Delete "${deletingCat?.name}"?`}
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">Categories</h2>
          <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
            Select a category to open its Visual Canvas, Notes, Links &amp; Timeline.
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

      {showNewCat && !editingCat && (
        <form
          onSubmit={handleCreateCategory}
          className="rounded-2xl p-4 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="font-semibold text-sm">Add Category to {product.name}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              autoFocus
              placeholder="Category name (e.g. Supplier Research, Specs...)"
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
              onClick={() => setShowNewCat(false)}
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
              Create
            </button>
          </div>
        </form>
      )}

      {SUGGESTED_CATEGORIES.some((s) => !categories.some((c) => c.name.toLowerCase() === s.toLowerCase())) && (
        <div
          className="rounded-xl p-2.5 border flex flex-wrap items-center gap-1.5 text-xs"
          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
        >
          <span style={{ color: 'var(--gd-muted)' }}>Optional ideas:</span>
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

      {categories.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2"
          style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
        >
          <div className="text-sm font-semibold">No categories yet in {product.name}</div>
          <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--gd-muted)' }}>
            Golden Deer Atlas never forces templates. Click <strong>+ New Category</strong> above or pick an optional suggestion.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categories.map((cat) => {
            const entryCount = data.entries.filter((e) => e.categoryId === cat.id).length;
            const nodeCount = data.canvasNodes.filter((n) => n.categoryId === cat.id).length;
            const badge = STATE_LABELS[cat.completionState];

            return (
              <div
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className="rounded-2xl p-4 border cursor-pointer transition-all hover:shadow-md flex flex-col justify-between gap-3"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="space-y-1.5">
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
                  className="pt-2.5 border-t flex items-center justify-between text-xs"
                  style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                >
                  <span>
                    {nodeCount} canvas cards · {entryCount} notes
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
    </div>
  );
};
