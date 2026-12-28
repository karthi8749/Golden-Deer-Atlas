import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  FolderPlus,
  Globe,
  History,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  CategoryCompletionState,
  MediaAsset,
  Product,
  ResearchCategory,
  ResearchEntry,
} from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { FormattedNoteContent, toggleChecklistLine } from '../common/FormattedNoteContent';
import { NotesPdfExportModal } from '../common/NotesPdfExportModal';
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

type CategoryInnerTab = 'notes' | 'canvas' | 'media' | 'timeline';

function isSafeHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function isSvgOrHtmlAsset(asset: MediaAsset): boolean {
  return (
    asset.mimeType === 'image/svg+xml' ||
    asset.mimeType === 'text/html' ||
    /\.(svg|html?)$/i.test(asset.filename)
  );
}

export const CategoriesSection: React.FC<{
  product: Product;
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
}> = ({ product, selectedCategoryId, onSelectCategory }) => {
  const {
    data,
    route,
    addCategory,
    updateCategory,
    deleteCategory,
    updateEntry,
    deleteEntry,
    saveEntrySnapshot,
    getAssetBlobUrl,
    notify,
  } = useWorkspace();

  const [catTab, setCatTab] = useState<CategoryInnerTab>('notes');
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<ResearchCategory | null>(null);
  const [deletingCat, setDeletingCat] = useState<ResearchCategory | null>(null);

  const [boxEditorOpen, setBoxEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ResearchEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<ResearchEntry | null>(null);
  const [diffEntry, setDiffEntry] = useState<ResearchEntry | null>(null);
  const [pdfExportOpen, setPdfExportOpen] = useState(false);
  const [pdfListTarget, setPdfListTarget] = useState<ResearchCategory | 'all' | null>(null);

  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);
  const entryRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);

  // Reset inner tab when switching between categories
  useEffect(() => {
    setCatTab('notes');
  }, [selectedCategoryId]);

  // Honor route.entryId: switch to Notes, scroll to entry, and highlight it
  useEffect(() => {
    if (!route.entryId || !selectedCategoryId) return;
    const match = data.entries.some(
      (e) => e.id === route.entryId && e.productId === product.id && e.categoryId === selectedCategoryId,
    );
    if (!match) return;
    setCatTab('notes');
    setHighlightedEntryId(route.entryId);
    const scrollTimer = window.setTimeout(() => {
      entryRefs.current.get(route.entryId!)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setHighlightedEntryId((cur) => (cur === route.entryId ? null : cur));
    }, 3500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [data.entries, product.id, route.entryId, selectedCategoryId]);

  // Load blob URL safely for lightbox preview / download
  useEffect(() => {
    if (!lightboxAsset) {
      setLightboxUrl(null);
      setLightboxLoading(false);
      return;
    }
    let active = true;
    setLightboxLoading(true);
    setLightboxUrl(null);
    getAssetBlobUrl(lightboxAsset.id)
      .then((resolved) => {
        if (!active) return;
        setLightboxUrl(resolved);
        setLightboxLoading(false);
        if (!resolved) {
          notify('File not cached locally yet — try Sync / Refresh from GitHub.', 'info');
        }
      })
      .catch(() => {
        if (!active) return;
        setLightboxUrl(null);
        setLightboxLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getAssetBlobUrl, lightboxAsset, notify]);

  // Escape closes Lightbox
  useEffect(() => {
    if (!lightboxAsset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxAsset(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxAsset]);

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

  // --- INSIDE A CATEGORY: Full Path Below Header + Notes (1st) -> Visual Canvas (2nd) -> Links & Files -> Timeline ---
  if (selectedCategory) {
    const catEntries = data.entries.filter(
      (e) => e.productId === product.id && e.categoryId === selectedCategory.id,
    );

    const tabs: Array<{ id: CategoryInnerTab; label: string }> = [
      { id: 'notes', label: `Notes (${catEntries.length})` },
      { id: 'canvas', label: 'Visual Canvas' },
      { id: 'media', label: 'Links & Files' },
      { id: 'timeline', label: 'Timeline' },
    ];

    return (
      <div className="space-y-4">
        {/* Full Untruncated Path & Category Title on Separate Clean Line Below Header */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onSelectCategory(undefined)}
              className="flex items-center gap-1 font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--gd-muted)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{product.name}</span>
            </button>
            <span style={{ color: 'var(--gd-muted)' }}>/</span>
            <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
              {selectedCategory.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-semibold break-words min-w-0">{selectedCategory.name}</h2>

            <div className="flex items-center gap-1.5 text-xs shrink-0">
              <select
                aria-label="Category completion status"
                value={selectedCategory.completionState}
                onChange={(e) =>
                  updateCategory(selectedCategory.id, {
                    completionState: e.target.value as CategoryCompletionState,
                  })
                }
                className="px-2.5 py-1.5 min-h-[44px] rounded-xl border bg-transparent font-medium cursor-pointer"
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
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
                title="Edit Category"
                aria-label="Edit Category"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeletingCat(selectedCategory)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border cursor-pointer hover:text-red-500"
                style={{ borderColor: 'var(--gd-border)' }}
                title="Delete Category"
                aria-label="Delete Category"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Inline Edit Category Form */}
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
                placeholder="Category name"
                className="px-3 py-2 rounded-xl border bg-transparent min-w-0"
                style={{ borderColor: 'var(--gd-border)' }}
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                className="px-3 py-2 rounded-xl border bg-transparent min-w-0"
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

        {/* Category Tabs: Sliding gold anchor-positioned underline + ARIA tab semantics */}
        <div
          role="tablist"
          aria-label="Category sections"
          className="gd-tabs flex flex-wrap items-center gap-1 border-b pb-2"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          {tabs.map((t) => {
            const active = catTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-tour={
                  t.id === 'notes'
                    ? 'cat-tab-notes'
                    : t.id === 'canvas'
                      ? 'cat-tab-canvas'
                      : undefined
                }
                onClick={() => setCatTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'gd-tab-active' : ''
                }`}
                style={{
                  backgroundColor: active ? 'var(--gd-gold-soft)' : 'transparent',
                  color: active ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* 1. NOTES (FIRST!) */}
        {catTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Notes</h3>
              <div className="flex items-center gap-2 shrink-0">
                {catEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPdfExportOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                    title="Download notes as PDF"
                  >
                    <FileDown className="w-3.5 h-3.5" style={{ color: '#C89B3C' }} />
                    <span>Download PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  data-tour="cat-notes-add"
                  onClick={() => {
                    setEditingEntry(null);
                    setBoxEditorOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </div>
            </div>

            {boxEditorOpen && !editingEntry && (
              <ResearchBoxEditor
                open
                inline
                productId={product.id}
                categoryId={selectedCategory.id}
                onClose={() => {
                  setBoxEditorOpen(false);
                  setEditingEntry(null);
                }}
              />
            )}

            {catEntries.length === 0 && !boxEditorOpen ? (
              <div
                className="rounded-2xl p-8 border border-dashed text-center text-xs"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              >
                <div className="text-sm font-semibold">No notes yet</div>
              </div>
            ) : catEntries.length > 0 ? (
              <div className={`grid grid-cols-1 gap-4 ${catEntries.length > 1 ? 'lg:grid-cols-2' : ''}`}>
                {catEntries.map((entry, idx) => {
                  if (boxEditorOpen && editingEntry?.id === entry.id) {
                    return (
                      <div key={entry.id} className={catEntries.length > 1 ? 'lg:col-span-2' : ''}>
                        <ResearchBoxEditor
                          open
                          inline
                          productId={product.id}
                          categoryId={selectedCategory.id}
                          editingEntry={entry}
                          onClose={() => {
                            setBoxEditorOpen(false);
                            setEditingEntry(null);
                          }}
                        />
                      </div>
                    );
                  }
                  const attachedAssets = data.assets.filter((a) => entry.linkedAssetIds.includes(a.id));
                  const attachedResources = data.resources.filter((r) =>
                    entry.linkedResourceIds.includes(r.id),
                  );
                  const imageAssets = attachedAssets.filter((a) => a.kind === 'image');
                  const fileAssets = attachedAssets.filter((a) => a.kind !== 'image');
                  const isHighlighted = highlightedEntryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      ref={(el) => {
                        if (el) entryRefs.current.set(entry.id, el);
                        else entryRefs.current.delete(entry.id);
                      }}
                      className="rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-shadow min-w-0"
                      style={{
                        backgroundColor: 'var(--gd-card)',
                        borderColor: isHighlighted ? '#C89B3C' : 'var(--gd-border)',
                        boxShadow: isHighlighted ? '0 0 0 2px rgba(200,155,60,0.4)' : undefined,
                      }}
                    >
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span
                              className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium capitalize"
                              style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                            >
                              {entry.entryType === 'box' ? 'Research' : entry.entryType}
                            </span>
                            <h3 className="text-sm sm:text-base font-semibold mt-1 break-words">
                              {entry.title}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => saveEntrySnapshot(entry.id)}
                              className="p-1.5 rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--gd-border)' }}
                              title="Save snapshot"
                              aria-label={`Save snapshot for ${entry.title}`}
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
                              aria-label={`Edit ${entry.title}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingEntry(entry)}
                              className="p-1.5 rounded-lg border cursor-pointer hover:text-red-500"
                              style={{ borderColor: 'var(--gd-border)' }}
                              title="Delete"
                              aria-label={`Delete ${entry.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {entry.content && (
                          <FormattedNoteContent
                            content={entry.content}
                            onToggleChecklist={(lineIdx) =>
                              updateEntry(entry.id, {
                                content: toggleChecklistLine(entry.content, lineIdx),
                              })
                            }
                          />
                        )}

                        {entry.decisionRationale && (
                          <div
                            className="rounded-xl p-2.5 text-xs border break-words"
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
                              <div key={cf.id} className="px-3 py-1.5 flex items-start justify-between gap-2 min-w-0">
                                <span className="min-w-0 break-words" style={{ color: 'var(--gd-muted)' }}>
                                  {cf.label || '(Unnamed)'}
                                </span>
                                {cf.type === 'url' && isSafeHttpUrl(cf.value) ? (
                                  <a
                                    href={cf.value.trim()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold underline min-w-0 break-all text-right"
                                    style={{ color: 'var(--gd-gold-strong)' }}
                                  >
                                    {cf.value}
                                  </a>
                                ) : (
                                  <span className="font-semibold min-w-0 break-words text-right">
                                    {cf.value}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {attachedResources.length > 0 && (
                          <div className="space-y-1.5">
                            {attachedResources.map((res) => (
                              <div
                                key={res.id}
                                className="rounded-xl px-3 py-2 border text-xs space-y-0.5 min-w-0"
                                style={{
                                  backgroundColor: 'var(--gd-subtle)',
                                  borderColor: 'var(--gd-border)',
                                }}
                              >
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  {isSafeHttpUrl(res.url) ? (
                                    <a
                                      href={res.url.trim()}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1.5 font-semibold hover:underline min-w-0"
                                      style={{ color: 'var(--gd-gold-strong)' }}
                                      title={res.url}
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
                                  <p className="text-xs leading-snug break-words" style={{ color: 'var(--gd-muted)' }}>
                                    {res.takeaway}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {imageAssets.length > 0 && (
                          <div className="flex flex-wrap items-start gap-3">
                            {imageAssets.map((ast) => (
                              <button
                                key={ast.id}
                                type="button"
                                onClick={() => setLightboxAsset(ast)}
                                className="group w-fit max-w-full rounded-xl overflow-hidden border cursor-pointer hover:border-[#C89B3C]/60 transition-all text-left"
                                style={{ borderColor: 'var(--gd-border)' }}
                                title={`Preview ${ast.filename}`}
                                aria-label={`Preview ${ast.filename}`}
                              >
                                <AssetPreview
                                  asset={ast}
                                  className="block max-h-44 sm:max-h-52 w-auto max-w-full object-contain group-hover:scale-[1.01] transition-transform"
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {fileAssets.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {fileAssets.map((ast) => (
                              <button
                                key={ast.id}
                                type="button"
                                onClick={() => setLightboxAsset(ast)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer hover:opacity-85 max-w-full"
                                style={{
                                  backgroundColor: 'var(--gd-subtle)',
                                  borderColor: 'var(--gd-border)',
                                }}
                                title={`Open or download ${ast.filename}`}
                                aria-label={`Open or download ${ast.filename}`}
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold)' }} />
                                <span className="truncate max-w-[210px] font-medium">{ast.filename}</span>
                              </button>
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
                          data-tour={idx === 0 ? 'cat-note-compare' : undefined}
                          onClick={() => setDiffEntry(entry)}
                          className="flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap"
                          style={{ color: 'var(--gd-gold-strong)' }}
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>Compare</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}

        {/* 2. VISUAL CANVAS */}
        {catTab === 'canvas' && (
          <VisualCanvas product={product} categoryId={selectedCategory.id} />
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

        {/* In-App Lightbox & Safe Download Modal */}
        {lightboxAsset && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
            onClick={() => setLightboxAsset(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cat-lightbox-title"
              className="w-full max-w-3xl rounded-2xl border overflow-hidden max-h-[90vh] flex flex-col"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-4 py-3 border-b flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <span id="cat-lightbox-title" className="text-sm font-semibold truncate">
                  {lightboxAsset.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {lightboxUrl && (
                    <a
                      href={lightboxUrl}
                      download={lightboxAsset.filename}
                      className="px-3 py-1 rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxAsset(null)}
                    className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
                    aria-label="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
                {lightboxLoading ? (
                  <div className="py-10 text-xs" style={{ color: 'var(--gd-muted)' }}>
                    Loading attachment...
                  </div>
                ) : !lightboxUrl ? (
                  <div className="text-center space-y-2 py-10 text-xs">
                    <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                    <div className="font-semibold">{lightboxAsset.filename}</div>
                    <p style={{ color: 'var(--gd-muted)' }}>
                      File not cached locally yet — try Sync / Refresh from GitHub.
                    </p>
                  </div>
                ) : lightboxAsset.kind === 'image' && !isSvgOrHtmlAsset(lightboxAsset) ? (
                  <img
                    src={lightboxUrl}
                    alt={lightboxAsset.title}
                    className="max-h-[70vh] w-auto object-contain rounded-lg"
                  />
                ) : lightboxAsset.mimeType === 'application/pdf' ? (
                  <div className="w-full space-y-3">
                    <iframe
                      src={lightboxUrl}
                      title={lightboxAsset.title}
                      className="w-full h-[65vh] rounded-lg"
                    />
                    <div className="flex justify-center">
                      <a
                        href={lightboxUrl}
                        download={lightboxAsset.filename}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                        style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download {lightboxAsset.filename}</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-3 py-10 text-xs">
                    <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                    <div className="font-semibold">{lightboxAsset.filename}</div>
                    <a
                      href={lightboxUrl}
                      download={lightboxAsset.filename}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {lightboxAsset.filename}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <NotesPdfExportModal
          open={pdfExportOpen}
          defaultHeading={`${product.name} — ${selectedCategory.name}`}
          defaultSideHeading={selectedCategory.description || ''}
          entries={catEntries}
          onClose={() => setPdfExportOpen(false)}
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">Categories</h2>

        <div className="flex items-center gap-2 shrink-0">
          {data.entries.some((e) => e.productId === product.id) && (
            <button
              type="button"
              onClick={() => setPdfListTarget('all')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              title="Download all notes in this product as PDF"
            >
              <FileDown className="w-3.5 h-3.5" style={{ color: '#C89B3C' }} />
              <span>Download PDF</span>
            </button>
          )}
          <button
            type="button"
            data-tour="cat-new"
            onClick={() => {
              setEditingCat(null);
              setNewCatName('');
              setNewCatDesc('');
              setShowNewCat(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <FolderPlus className="w-4 h-4" />
            <span>+ New Category</span>
          </button>
        </div>
      </div>

      {showNewCat && !editingCat && (
        <form
          onSubmit={handleCreateCategory}
          className="rounded-2xl p-4 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              autoFocus
              placeholder="Category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-transparent min-w-0"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-transparent min-w-0"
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
          className="gd-pill-row rounded-xl p-2.5 border items-center text-xs"
          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
        >
          <span style={{ color: 'var(--gd-muted)' }}>Suggestions:</span>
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
              className="px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-85 whitespace-nowrap"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              + {sug}
            </button>
          ))}
        </div>
      )}

      {categories.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center text-xs"
          style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
        >
          <div className="text-sm font-semibold">No categories yet</div>
        </div>
      ) : (
        <div className="gd-subgrid-grid">
          {categories.map((cat, idx) => {
            const entryCount = data.entries.filter((e) => e.categoryId === cat.id).length;
            const nodeCount = data.canvasNodes.filter((n) => n.categoryId === cat.id).length;
            const badge = STATE_LABELS[cat.completionState];

            return (
              <div
                key={cat.id}
                role="button"
                tabIndex={0}
                data-tour={idx === 0 ? 'cat-card' : undefined}
                onClick={() => onSelectCategory(cat.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCategory(cat.id);
                  }
                }}
                className="gd-card gd-subgrid-card rounded-2xl p-4 border cursor-pointer"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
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

                <div className="space-y-1 min-w-0">
                  <h3 className="text-base font-semibold break-words">{cat.name}</h3>
                  {cat.description && (
                    <p className="text-xs line-clamp-2 break-words" style={{ color: 'var(--gd-muted)' }}>
                      {cat.description}
                    </p>
                  )}
                </div>

                <div
                  className="pt-2.5 border-t flex items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                >
                  <span>
                    {entryCount} notes · {nodeCount} canvas
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {entryCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPdfListTarget(cat);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-surface)', color: 'var(--gd-text)' }}
                        title={`Download ${cat.name} notes as PDF`}
                        aria-label={`Download ${cat.name} notes as PDF`}
                      >
                        <FileDown className="w-3 h-3" style={{ color: '#C89B3C' }} />
                        <span>PDF</span>
                      </button>
                    )}
                    <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                      Open →
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pdfListTarget && (
        <NotesPdfExportModal
          open={Boolean(pdfListTarget)}
          defaultHeading={
            pdfListTarget === 'all'
              ? product.name
              : `${product.name} — ${pdfListTarget.name}`
          }
          defaultSideHeading={
            pdfListTarget === 'all'
              ? product.description || ''
              : pdfListTarget.description || ''
          }
          entries={
            pdfListTarget === 'all'
              ? (() => {
                  const catOrder = new Map(categories.map((c, i) => [c.id, i]));
                  return data.entries
                    .filter((e) => e.productId === product.id)
                    .sort((a, b) => {
                      const oa = a.categoryId ? (catOrder.get(a.categoryId) ?? 999) : 999;
                      const ob = b.categoryId ? (catOrder.get(b.categoryId) ?? 999) : 999;
                      if (oa !== ob) return oa - ob;
                      return a.createdAt.localeCompare(b.createdAt);
                    });
                })()
              : data.entries.filter(
                  (e) => e.productId === product.id && e.categoryId === pdfListTarget.id,
                )
          }
          categoryNamesById={
            pdfListTarget === 'all'
              ? Object.fromEntries(categories.map((c) => [c.id, c.name]))
              : undefined
          }
          onClose={() => setPdfListTarget(null)}
        />
      )}
    </div>
  );
};
