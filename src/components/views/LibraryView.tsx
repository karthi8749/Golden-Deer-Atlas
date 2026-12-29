import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Globe,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MediaAsset, ResearchEntry } from '../../types/workspace';
import { formatBytes, formatRelativeTime } from '../../utils/format';
import { evaluateStaleness } from '../../utils/researchIntel';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { FormattedNoteContent, toggleChecklistLine } from '../common/FormattedNoteContent';
import { NotesPdfExportModal } from '../common/NotesPdfExportModal';
import { ConflictAlertsBar } from '../product/ConflictAlertsBar';
import { DiffCompareModal } from '../product/DiffCompareModal';
import { ResearchBoxEditor } from '../product/ResearchBoxEditor';

function safeHttpUrl(url?: string): string | null {
  const trimmed = (url || '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function isUnsafeInlineMime(mimeType?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  return mime === 'image/svg+xml' || mime === 'text/html' || mime === 'application/xhtml+xml';
}

export const LibraryView: React.FC<{ scopedProductId?: string }> = ({ scopedProductId }) => {
  const {
    data,
    route,
    openProduct,
    updateEntry,
    deleteEntry,
    markEntryVerified,
    getAssetBlobUrl,
    notify,
  } = useWorkspace();
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState<string>(scopedProductId || 'all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ResearchEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<ResearchEntry | null>(null);
  const [diffEntry, setDiffEntry] = useState<ResearchEntry | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [pairDiffOpen, setPairDiffOpen] = useState(false);
  const [pdfExportOpen, setPdfExportOpen] = useState(false);

  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const activeProd = scopedProductId || productFilter;

  const resourceMap = useMemo(() => {
    const map = new Map(data.resources.map((r) => [r.id, r]));
    return map;
  }, [data.resources]);

  const assetMap = useMemo(() => {
    const map = new Map(data.assets.map((a) => [a.id, a]));
    return map;
  }, [data.assets]);

  useEffect(() => {
    if (!previewAsset) {
      setPreviewUrl(null);
      setPreviewLoading(false);
      return;
    }
    let active = true;
    setPreviewUrl(null);
    setPreviewLoading(true);
    getAssetBlobUrl(previewAsset.id)
      .then((resolved) => {
        if (active) {
          setPreviewUrl(resolved);
          setPreviewLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setPreviewUrl(null);
          setPreviewLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [previewAsset?.id, getAssetBlobUrl]);

  useEffect(() => {
    if (!previewAsset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewAsset(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewAsset]);

  // Scroll to deep-linked entry when route.entryId targets this view
  useEffect(() => {
    if (!route.entryId) return;
    const target = Array.from(document.querySelectorAll('[data-entry-id]')).find(
      (el) => el.getAttribute('data-entry-id') === route.entryId,
    );
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [route.entryId]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.entries.filter((e) => {
      if (activeProd !== 'all' && e.productId !== activeProd) return false;
      if (typeFilter !== 'all' && e.entryType !== typeFilter) return false;
      if (!q) return true;
      const cf = e.customFields.map((f) => `${f.label} ${f.value}`).join(' ');
      const linkMatch = e.linkedResourceIds.some((rid) => {
        const res = resourceMap.get(rid);
        if (!res) return false;
        return (
          res.title.toLowerCase().includes(q) ||
          res.url.toLowerCase().includes(q) ||
          res.domain.toLowerCase().includes(q) ||
          res.takeaway.toLowerCase().includes(q)
        );
      });
      const assetMatch = e.linkedAssetIds.some((aid) => {
        const ast = assetMap.get(aid);
        if (!ast) return false;
        return (
          ast.title.toLowerCase().includes(q) ||
          ast.filename.toLowerCase().includes(q) ||
          ast.caption.toLowerCase().includes(q)
        );
      });
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.decisionRationale || '').toLowerCase().includes(q) ||
        cf.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q)) ||
        linkMatch ||
        assetMatch
      );
    });
  }, [activeProd, assetMap, data.entries, resourceMap, search, typeFilter]);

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

  const handleDownloadAsset = async (asset: MediaAsset) => {
    const url = await getAssetBlobUrl(asset.id);
    if (!url) {
      notify('File not cached locally yet — try Sync / Refresh from GitHub.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = asset.filename || asset.title || 'download';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleOpenAsset = (asset: MediaAsset) => {
    setPreviewAsset(asset);
  };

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
              className="flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--gd-gold)', backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Compare (2)</span>
            </button>
          )}
          {list.length > 0 && (
            <button
              type="button"
              onClick={() => setPdfExportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              title="Download filtered notes as PDF"
            >
              <FileDown className="w-3.5 h-3.5" style={{ color: '#C89B3C' }} />
              <span>Download PDF</span>
            </button>
          )}
          <button
            type="button"
            data-tour="lib-add"
            onClick={() => {
              setEditingEntry(null);
              setEditorOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer whitespace-nowrap"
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
            aria-label="Search research notes, links, files, rationales"
            placeholder="Search notes, links, files, rationales..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>

        {!scopedProductId && (
          <select
            aria-label="Filter notes by product"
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
          aria-label="Filter notes by type"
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

      {scopedProductId && <ConflictAlertsBar productId={scopedProductId} compact />}

      {editorOpen && !editingEntry && (
        <ResearchBoxEditor
          open
          inline
          productId={scopedProductId}
          onClose={() => {
            setEditorOpen(false);
            setEditingEntry(null);
          }}
        />
      )}

      {list.length === 0 && !editorOpen ? (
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
            if (editorOpen && editingEntry?.id === e.id) {
              return (
                <ResearchBoxEditor
                  key={e.id}
                  open
                  inline
                  productId={e.productId ?? scopedProductId}
                  categoryId={e.categoryId}
                  editingEntry={e}
                  onClose={() => {
                    setEditorOpen(false);
                    setEditingEntry(null);
                  }}
                />
              );
            }
            const prod = data.products.find((p) => p.id === e.productId);
            const cat = data.categories.find((c) => c.id === e.categoryId && c.productId === e.productId);
            const checkedForPair = selectedForCompare.includes(e.id);
            const isHighlighted = route.entryId === e.id;
            const attachedResources = data.resources.filter((r) => e.linkedResourceIds.includes(r.id));
            const attachedAssets = data.assets.filter((a) => e.linkedAssetIds.includes(a.id));
            const imageAssets = attachedAssets.filter((a) => a.kind === 'image');
            const fileAssets = attachedAssets.filter((a) => a.kind !== 'image');
            const staleness = evaluateStaleness(e, data.settings.staleDefaults);

            return (
              <div
                key={e.id}
                data-entry-id={e.id}
                className="rounded-2xl p-4 border space-y-2.5 text-xs transition-shadow"
                style={{
                  backgroundColor: 'var(--gd-card)',
                  borderColor: checkedForPair || isHighlighted ? 'var(--gd-gold)' : 'var(--gd-border)',
                  boxShadow: isHighlighted ? '0 0 0 2px var(--gd-gold-soft)' : undefined,
                  opacity: e.archivedByConflict ? 0.68 : 1,
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-md font-medium capitalize"
                        style={{ backgroundColor: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' }}
                      >
                        {e.entryType === 'box' ? 'Research' : e.entryType}
                      </span>
                      {e.archivedByConflict && (
                        <span
                          className="px-2 py-0.5 rounded-md font-medium"
                          style={{ backgroundColor: 'rgba(100,116,139,0.18)', color: 'var(--gd-muted)' }}
                          title={e.archivedReason || 'Archived after conflict resolution'}
                        >
                          Superseded
                        </span>
                      )}
                      {!e.archivedByConflict && staleness.isStale && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium"
                          style={{ backgroundColor: 'rgba(217,119,6,0.14)', color: '#D97706' }}
                          title={staleness.label}
                        >
                          <Clock className="w-3 h-3" />
                          Stale · {staleness.ageDays}d
                        </span>
                      )}
                      {prod && <span style={{ color: 'var(--gd-muted)' }}>{prod.name}</span>}
                      {cat && <span style={{ color: 'var(--gd-muted)' }}>/ {cat.name}</span>}
                      <span style={{ color: 'var(--gd-muted)' }}>· {formatRelativeTime(e.updatedAt)}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold">{e.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!e.archivedByConflict && staleness.isStale && (
                      <button
                        type="button"
                        onClick={() => markEntryVerified(e.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-lg border font-medium cursor-pointer"
                        style={{ borderColor: 'rgba(21,128,61,0.4)', color: 'var(--gd-success)' }}
                        title="Mark this note as freshly re-verified"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verify</span>
                      </button>
                    )}
                    <label
                      data-tour={idx === 0 ? 'lib-compare-check' : undefined}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-lg border cursor-pointer"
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
                      aria-label={`View history for ${e.title}`}
                      className="px-2.5 py-1.5 min-h-[38px] rounded-lg border cursor-pointer"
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
                      aria-label={`Edit ${e.title}`}
                      className="px-2.5 py-1.5 min-h-[38px] rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      Edit
                    </button>
                    {e.productId && prod && (
                      <button
                        type="button"
                        onClick={() =>
                          openProduct(
                            e.productId!,
                            cat ? 'categories' : 'notes',
                            cat?.id,
                            e.id,
                          )
                        }
                        className="px-2.5 py-1.5 min-h-[38px] rounded-lg font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-gold-strong)' }}
                      >
                        Open
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeletingEntry(e)}
                      aria-label={`Delete ${e.title}`}
                      title="Delete note"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {e.content && (
                  <FormattedNoteContent
                    content={e.content}
                    onToggleChecklist={(lineIdx) =>
                      updateEntry(e.id, {
                        content: toggleChecklistLine(e.content, lineIdx),
                      })
                    }
                  />
                )}

                {e.decisionRationale && (
                  <div
                    className="rounded-xl p-2.5 text-xs border"
                    style={{ backgroundColor: 'var(--gd-gold-soft)', borderColor: 'var(--gd-gold)' }}
                  >
                    <strong>Why:</strong> {e.decisionRationale}
                  </div>
                )}

                {attachedResources.length > 0 && (
                  <div className="space-y-1.5">
                    {attachedResources.map((res) => {
                      const safeUrl = safeHttpUrl(res.url);
                      return (
                        <div
                          key={res.id}
                          className="rounded-xl px-3 py-2 border space-y-0.5"
                          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            {safeUrl ? (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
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
                      );
                    })}
                  </div>
                )}

                {imageAssets.length > 0 && (
                  <div className="flex flex-wrap items-start gap-3">
                    {imageAssets.map((ast) => (
                      <button
                        key={ast.id}
                        type="button"
                        onClick={() => handleOpenAsset(ast)}
                        aria-label={`Preview ${ast.title || ast.filename}`}
                        title={`Open ${ast.filename}`}
                        className="group w-fit max-w-full rounded-xl overflow-hidden border cursor-pointer hover:border-[#C89B3C]/60 transition-all text-left"
                        style={{ borderColor: 'var(--gd-border)' }}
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
                        onClick={() => handleOpenAsset(ast)}
                        aria-label={`Open ${ast.filename}`}
                        title={`Open ${ast.filename}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border text-xs cursor-pointer hover:opacity-85 max-w-full"
                        style={{
                          backgroundColor: 'var(--gd-subtle)',
                          borderColor: 'var(--gd-border)',
                        }}
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
                        <span className="truncate max-w-[210px] font-medium">{ast.filename}</span>
                        <span className="text-[11px] shrink-0" style={{ color: 'var(--gd-muted)' }}>
                          ({formatBytes(ast.sizeBytes)})
                        </span>
                      </button>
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

                {e.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {e.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md text-[11px]"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Compare Bar (easy to reach on mobile when scrolled) */}
      {selectedForCompare.length > 0 && (
        <div
          className="sticky bottom-20 md:bottom-4 z-20 mx-auto max-w-md rounded-2xl px-3.5 py-2.5 border shadow-lg flex items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <span className="font-medium truncate">
            {pairEntries
              ? '2 notes selected to compare'
              : '1 note selected — pick 1 more'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedForCompare([])}
              className="px-2.5 py-1.5 min-h-[38px] rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Clear
            </button>
            {pairEntries && (
              <button
                type="button"
                onClick={() => setPairDiffOpen(true)}
                className="flex items-center gap-1 px-3 py-1.5 min-h-[38px] rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Compare (2)</span>
              </button>
            )}
          </div>
        </div>
      )}
      <DiffCompareModal open={Boolean(diffEntry)} entry={diffEntry} onClose={() => setDiffEntry(null)} />
      <DiffCompareModal
        open={pairDiffOpen && Boolean(pairEntries)}
        compareEntries={pairEntries}
        onClose={() => setPairDiffOpen(false)}
      />

      {/* Safe Attachment Preview / Download Modal */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewAsset.title || previewAsset.filename}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border overflow-hidden max-h-[90vh] flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-2.5 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <span className="text-sm font-semibold truncate">
                {previewAsset.title || previewAsset.filename}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {previewUrl ? (
                  <a
                    href={previewUrl}
                    download={previewAsset.filename || previewAsset.title || 'download'}
                    className="px-3 py-1.5 min-h-[40px] rounded-lg border text-xs font-medium inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadAsset(previewAsset)}
                    className="px-3 py-1.5 min-h-[40px] rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAsset(null)}
                  aria-label="Close preview"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
              {previewLoading ? (
                <div className="py-12 text-xs" style={{ color: 'var(--gd-muted)' }}>
                  Loading preview...
                </div>
              ) : !previewUrl ? (
                <div className="text-center space-y-2 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{previewAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    File not cached locally yet — try Sync / Refresh from GitHub.
                  </p>
                </div>
              ) : previewAsset.kind === 'image' && !isUnsafeInlineMime(previewAsset.mimeType) ? (
                <img
                  src={previewUrl}
                  alt={previewAsset.title || previewAsset.filename}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              ) : previewAsset.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewUrl}
                  title={previewAsset.title || previewAsset.filename}
                  className="w-full h-[70vh] rounded-lg"
                />
              ) : (
                <div className="text-center space-y-3 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{previewAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    Click Download above to save or open this file safely on your device.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <NotesPdfExportModal
        open={pdfExportOpen}
        defaultHeading={
          scopedProductId
            ? `${data.products.find((p) => p.id === scopedProductId)?.name || 'Product'} — Notes`
            : 'Research Library Notes'
        }
        entries={list}
        categoryNamesById={Object.fromEntries(data.categories.map((c) => [c.id, c.name]))}
        onClose={() => setPdfExportOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deletingEntry)}
        title="Delete Note?"
        message={`Delete "${deletingEntry?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeletingEntry(null)}
        onConfirm={() => {
          if (deletingEntry) {
            deleteEntry(deletingEntry.id);
            setSelectedForCompare((prev) => prev.filter((id) => id !== deletingEntry.id));
            notify('Note deleted.', 'info');
          }
          setDeletingEntry(null);
        }}
      />
    </div>
  );
};
