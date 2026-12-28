import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  FileDown,
  GripVertical,
  Square,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ResearchEntry } from '../../types/workspace';
import { printResearchNotesAsPdf } from '../../utils/pdfExport';

interface NotesPdfExportModalProps {
  open: boolean;
  defaultHeading: string;
  defaultSideHeading?: string;
  entries: ResearchEntry[];
  categoryNamesById?: Record<string, string>;
  onClose: () => void;
}

export const NotesPdfExportModal: React.FC<NotesPdfExportModalProps> = ({
  open,
  defaultHeading,
  defaultSideHeading = '',
  entries,
  categoryNamesById,
  onClose,
}) => {
  const { data, getAssetBlobUrl, notify } = useWorkspace();
  const [categoryHeading, setCategoryHeading] = useState(defaultHeading);
  const [sideHeading, setSideHeading] = useState(defaultSideHeading);
  const [orderedEntries, setOrderedEntries] = useState<ResearchEntry[]>(entries);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(entries.map((e) => e.id)),
  );
  const [includeLinks, setIncludeLinks] = useState(true);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (open) {
      setCategoryHeading(defaultHeading);
      setSideHeading(defaultSideHeading);
      setOrderedEntries(entries);
      setSelectedIds(new Set(entries.map((e) => e.id)));
    }
  }, [open, defaultHeading, defaultSideHeading, entries]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const moveEntry = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedEntries.length) return;
    const next = [...orderedEntries];
    [next[index], next[target]] = [next[target], next[index]];
    setOrderedEntries(next);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSortOldestFirst = () => {
    setOrderedEntries(
      orderedEntries.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
  };

  const handleSortNewestFirst = () => {
    setOrderedEntries(
      orderedEntries.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  };

  const handleReverse = () => {
    setOrderedEntries(orderedEntries.toReversed());
  };

  const selectedOrderedEntries = orderedEntries.filter((e) => selectedIds.has(e.id));

  const handleDownload = async () => {
    if (selectedOrderedEntries.length === 0 || exporting) return;
    setExporting(true);
    try {
      await printResearchNotesAsPdf({
        categoryHeading: categoryHeading.trim() || defaultHeading || 'Research Notes',
        sideHeading: sideHeading.trim(),
        entries: selectedOrderedEntries,
        assets: data.assets,
        resources: data.resources,
        getAssetBlobUrl,
        categoryNamesById,
        includeTimestamps: false,
        includeLinks,
      });
    } catch {
      notify('Could not prepare PDF export.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Notes as PDF"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px] gd-dialog-backdrop overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="gd-dialog-panel w-full max-w-2xl rounded-2xl border p-5 sm:p-6 shadow-2xl my-6"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
            >
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">Export Notes as PDF</h2>
              <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Customize headings and reorder notes before saving
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Headings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                style={{ color: 'var(--gd-muted)' }}
              >
                Category Heading (Top)
              </label>
              <input
                type="text"
                value={categoryHeading}
                onChange={(e) => setCategoryHeading(e.target.value)}
                placeholder="e.g., Cocopeat — Product Analysis"
                className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </div>

            <div>
              <label
                className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                style={{ color: 'var(--gd-muted)' }}
              >
                Side Heading (Subtitle)
              </label>
              <input
                type="text"
                value={sideHeading}
                onChange={(e) => setSideHeading(e.target.value)}
                placeholder="e.g., Supplier Specs & EC Notes"
                className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </div>
          </div>

          {/* Reorder Controls */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--gd-muted)' }}
              >
                Note Order ({selectedOrderedEntries.length} of {orderedEntries.length} selected)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSortOldestFirst}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer"
                  style={{ backgroundColor: 'var(--gd-surface)', borderColor: 'var(--gd-border)' }}
                >
                  Oldest First
                </button>
                <button
                  type="button"
                  onClick={handleSortNewestFirst}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer"
                  style={{ backgroundColor: 'var(--gd-surface)', borderColor: 'var(--gd-border)' }}
                >
                  Newest First
                </button>
                <button
                  type="button"
                  onClick={handleReverse}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer"
                  style={{ backgroundColor: 'var(--gd-surface)', borderColor: 'var(--gd-border)' }}
                >
                  <ArrowUpDown className="w-3 h-3" style={{ color: '#C89B3C' }} />
                  Reverse
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {orderedEntries.map((entry, idx) => {
                const isSelected = selectedIds.has(entry.id);
                const imgCount = entry.linkedAssetIds.filter((id) => {
                  const ast = data.assets.find((a) => a.id === id);
                  return ast && ast.kind === 'image';
                }).length;

                return (
                  <div
                    key={entry.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragIndex === null || dragIndex === idx) return;
                      const next = [...orderedEntries];
                      const [moved] = next.splice(dragIndex, 1);
                      next.splice(idx, 0, moved);
                      setDragIndex(idx);
                      setOrderedEntries(next);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-opacity ${
                      isSelected ? 'opacity-100' : 'opacity-55'
                    }`}
                    style={{
                      backgroundColor: 'var(--gd-surface)',
                      borderColor: 'var(--gd-border)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical
                        className="w-4 h-4 cursor-grab shrink-0 hidden sm:block"
                        style={{ color: 'var(--gd-muted)' }}
                      />
                      <button
                        type="button"
                        onClick={() => toggleSelect(entry.id)}
                        className="shrink-0 cursor-pointer"
                        title={isSelected ? 'Exclude from PDF' : 'Include in PDF'}
                        aria-label={isSelected ? `Exclude ${entry.title}` : `Include ${entry.title}`}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4" style={{ color: '#C89B3C' }} />
                        ) : (
                          <Square className="w-4 h-4" style={{ color: 'var(--gd-muted)' }} />
                        )}
                      </button>
                      <span className="text-xs font-bold w-5 shrink-0" style={{ color: '#C89B3C' }}>
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold truncate">
                          {entry.title || 'Untitled Note'}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                          {entry.categoryId && categoryNamesById?.[entry.categoryId] && (
                            <span
                              className="px-1.5 py-0.2 rounded font-medium"
                              style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                            >
                              {categoryNamesById[entry.categoryId]}
                            </span>
                          )}
                          <span>
                            {imgCount} {imgCount === 1 ? 'image' : 'images'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveEntry(idx, -1)}
                        disabled={idx === 0}
                        title="Move Up"
                        aria-label={`Move ${entry.title} up`}
                        className="p-1.5 rounded-lg disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveEntry(idx, 1)}
                        disabled={idx === orderedEntries.length - 1}
                        title="Move Down"
                        aria-label={`Move ${entry.title} down`}
                        className="p-1.5 rounded-lg disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeLinks}
                onChange={(e) => setIncludeLinks(e.target.checked)}
                className="accent-[#C89B3C] rounded"
              />
              <span>Include web links</span>
            </label>
          </div>
        </div>

        <div
          className="mt-5 pt-4 border-t flex items-center justify-end gap-2"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={selectedOrderedEntries.length === 0 || exporting}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <FileDown className="w-4 h-4" />
            <span>
              {exporting ? 'Preparing...' : `Download PDF (${selectedOrderedEntries.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
