import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MediaAsset } from '../../types/workspace';
import { formatBytes, formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';

function isUnsafeInlineMime(mimeType?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  return mime === 'image/svg+xml' || mime === 'text/html' || mime === 'application/xhtml+xml';
}

export const VisualLibraryView: React.FC<{
  scopedProductId?: string;
  scopedCategoryId?: string;
}> = ({ scopedProductId, scopedCategoryId }) => {
  const { data, uploadAsset, updateAsset, deleteAsset, getAssetBlobUrl, notify } = useWorkspace();

  const [kindFilter, setKindFilter] = useState<'all' | 'image' | 'document'>('all');
  const [search, setSearch] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);
  const [editingAsset, setEditingAsset] = useState<MediaAsset | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [deleting, setDeleting] = useState<MediaAsset | null>(null);

  const currentLightboxAsset = lightboxAsset
    ? data.assets.find((a) => a.id === lightboxAsset.id) ?? lightboxAsset
    : null;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter((a) => {
      if (scopedProductId && a.productId !== scopedProductId) return false;
      if (scopedCategoryId && a.categoryId !== scopedCategoryId) return false;
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.filename.toLowerCase().includes(q) ||
        a.caption.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [data.assets, kindFilter, scopedCategoryId, scopedProductId, search]);

  useEffect(() => {
    if (!lightboxAsset) {
      setLightboxUrl(null);
      setLightboxLoading(false);
      return;
    }
    let active = true;
    setLightboxUrl(null);
    setLightboxLoading(true);
    getAssetBlobUrl(lightboxAsset.id)
      .then((resolved) => {
        if (active) {
          setLightboxUrl(resolved);
          setLightboxLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLightboxUrl(null);
          setLightboxLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [lightboxAsset?.id, getAssetBlobUrl]);

  // Escape closes Edit modal first, then Lightbox
  useEffect(() => {
    if (!lightboxAsset && !editingAsset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingAsset) setEditingAsset(null);
      else if (lightboxAsset) setLightboxAsset(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingAsset, lightboxAsset]);

  // Global clipboard paste listener while viewing Visual Library (skip if any modal dialog is open)
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            await uploadAsset(f, {
              title: `Pasted image ${new Date().toLocaleTimeString()}`,
              productId: scopedProductId,
              categoryId: scopedCategoryId,
            });
            notify('Pasted image saved!', 'success');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [notify, scopedCategoryId, scopedProductId, uploadAsset]);

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    for (const f of files) {
      await uploadAsset(f, { productId: scopedProductId, categoryId: scopedCategoryId });
    }
    notify(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''}.`, 'success');
  };

  const handleDownload = async (asset: MediaAsset) => {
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

  const openEditModal = (asset: MediaAsset) => {
    setEditingAsset(asset);
    setEditTitle(asset.title);
    setEditCaption(asset.caption || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsset || !editTitle.trim()) return;
    updateAsset(editingAsset.id, {
      title: editTitle.trim(),
      caption: editCaption.trim(),
    });
    notify('File details updated.', 'success');
    setEditingAsset(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">Images &amp; Documents</h2>

        <label
          data-tour="vis-upload"
          className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Files</span>
          <input
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = '';
              void handleFiles(picked);
            }}
          />
        </label>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(Array.from(e.dataTransfer.files || []));
        }}
        className="rounded-2xl p-4 border-2 border-dashed text-center text-xs transition-colors"
        style={{
          borderColor: dragOver ? '#C89B3C' : 'var(--gd-border)',
          backgroundColor: dragOver ? 'var(--gd-gold-soft)' : 'var(--gd-subtle)',
          color: 'var(--gd-muted)',
        }}
      >
        Drag &amp; drop images or documents here, or press <strong>Ctrl+V</strong> to paste a screenshot directly.
      </div>

      {/* Filter Bar */}
      <div data-tour="vis-filters" className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Search images and documents"
            placeholder="Search images & documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>
        {(['all', 'image', 'document'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className="px-3 py-2 min-h-[40px] rounded-xl border capitalize cursor-pointer"
            style={{
              backgroundColor: kindFilter === k ? 'var(--gd-gold-soft)' : 'var(--gd-card)',
              borderColor: kindFilter === k ? 'var(--gd-gold)' : 'var(--gd-border)',
              color: kindFilter === k ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
            }}
          >
            {k === 'all' ? 'All Files' : `${k}s`}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      {list.length === 0 ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <ImageIcon className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No images or documents uploaded yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Keep sample block photos, lab test PDFs, packing layouts, and price sheets organized here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((asset) => {
            const prod = data.products.find((p) => p.id === asset.productId);
            return (
              <div
                key={asset.id}
                className="rounded-2xl border overflow-hidden flex flex-col justify-between"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <button
                  type="button"
                  onClick={() => setLightboxAsset(asset)}
                  aria-label={`Preview ${asset.title}`}
                  className="w-full block cursor-pointer relative group text-left"
                >
                  <AssetPreview asset={asset} className="w-full h-44 object-cover" />
                </button>

                <div className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{asset.title}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--gd-muted)' }}>
                        {prod ? `${prod.name} · ` : ''}
                        {formatBytes(asset.sizeBytes)} · {formatRelativeTime(asset.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Edit details"
                        aria-label={`Edit ${asset.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(asset)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Download"
                        aria-label={`Download ${asset.title}`}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(asset)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Delete"
                        aria-label={`Delete ${asset.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {asset.caption && <p style={{ color: 'var(--gd-muted)' }}>{asset.caption}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {currentLightboxAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={currentLightboxAsset.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setLightboxAsset(null)}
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
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{currentLightboxAsset.title}</div>
                {currentLightboxAsset.caption && (
                  <div className="text-xs truncate" style={{ color: 'var(--gd-muted)' }}>
                    {currentLightboxAsset.caption}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(currentLightboxAsset)}
                  className="px-3 py-1.5 min-h-[40px] rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1"
                  style={{ borderColor: 'var(--gd-border)' }}
                  aria-label={`Edit ${currentLightboxAsset.title}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {lightboxUrl ? (
                  <a
                    href={lightboxUrl}
                    download={currentLightboxAsset.filename || currentLightboxAsset.title || 'download'}
                    className="px-3 py-1.5 min-h-[40px] rounded-lg border text-xs inline-flex items-center gap-1"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownload(currentLightboxAsset)}
                    className="px-3 py-1.5 min-h-[40px] rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxAsset(null)}
                  aria-label="Close preview"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
              {lightboxLoading ? (
                <div className="py-12 text-xs" style={{ color: 'var(--gd-muted)' }}>
                  Loading preview...
                </div>
              ) : !lightboxUrl ? (
                <div className="text-center space-y-2 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{currentLightboxAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    File not cached locally yet — try Sync / Refresh from GitHub.
                  </p>
                </div>
              ) : currentLightboxAsset.kind === 'image' && !isUnsafeInlineMime(currentLightboxAsset.mimeType) ? (
                <img
                  src={lightboxUrl}
                  alt={currentLightboxAsset.title}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              ) : currentLightboxAsset.mimeType === 'application/pdf' ? (
                <iframe
                  src={lightboxUrl}
                  title={currentLightboxAsset.title}
                  className="w-full h-[70vh] rounded-lg"
                />
              ) : (
                <div className="text-center space-y-3 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{currentLightboxAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    Click Download above to open or save this file safely.
                  </p>
                  <a
                    href={lightboxUrl}
                    download={currentLightboxAsset.filename || currentLightboxAsset.title || 'download'}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl font-semibold"
                    style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {currentLightboxAsset.filename}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Asset Modal */}
      {editingAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingAsset.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setEditingAsset(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <h3 className="text-sm font-semibold">Edit File Details</h3>
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                aria-label="Close edit modal"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3 text-xs">
              <label className="space-y-1 block">
                <span className="font-medium">Title *</span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Caption / Notes</span>
                <textarea
                  rows={3}
                  placeholder="Optional caption or context..."
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAsset(null)}
                  className="px-4 py-2 min-h-[40px] rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editTitle.trim()}
                  className="px-4 py-2 min-h-[40px] rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete File?"
        message={`Delete "${deleting?.title}" permanently?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await deleteAsset(deleting.id);
            if (lightboxAsset?.id === deleting.id) setLightboxAsset(null);
          }
          setDeleting(null);
        }}
      />
    </div>
  );
};
