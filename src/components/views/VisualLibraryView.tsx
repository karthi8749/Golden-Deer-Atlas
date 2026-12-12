import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Image as ImageIcon,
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

export const VisualLibraryView: React.FC<{
  scopedProductId?: string;
  scopedCategoryId?: string;
}> = ({ scopedProductId, scopedCategoryId }) => {
  const { data, uploadAsset, deleteAsset, getAssetBlobUrl, notify } = useWorkspace();

  const [kindFilter, setKindFilter] = useState<'all' | 'image' | 'document'>('all');
  const [search, setSearch] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<MediaAsset | null>(null);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter((a) => {
      if (scopedProductId && a.productId !== scopedProductId) return false;
      if (scopedCategoryId && a.categoryId && a.categoryId !== scopedCategoryId) return false;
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
      return;
    }
    getAssetBlobUrl(lightboxAsset.id).then(setLightboxUrl);
  }, [lightboxAsset, getAssetBlobUrl]);

  // Global clipboard paste listener while viewing Visual Library
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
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
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [notify, scopedCategoryId, scopedProductId, uploadAsset]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const f of Array.from(files)) {
      await uploadAsset(f, { productId: scopedProductId, categoryId: scopedCategoryId });
    }
    notify(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''}.`, 'success');
  };

  const handleDownload = async (asset: MediaAsset) => {
    const url = await getAssetBlobUrl(asset.id);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = asset.filename;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">Visual Library (Images &amp; Documents)</h2>
          <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
            Upload product photos, sample checks, screenshots (Ctrl+V), PDFs, and Excel quotes — synced across Laptop &amp; Mobile.
          </p>
        </div>

        <label
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Files</span>
          <input
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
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
          handleFiles(e.dataTransfer.files);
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
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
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
            className="px-3 py-2 rounded-xl border capitalize cursor-pointer"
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
                <div
                  onClick={() => setLightboxAsset(asset)}
                  className="cursor-pointer relative group"
                >
                  <AssetPreview asset={asset} className="w-full h-44 object-cover" />
                </div>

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
                        onClick={() => handleDownload(asset)}
                        className="p-1.5 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(asset)}
                        className="p-1.5 rounded-lg border cursor-pointer hover:text-red-500"
                        style={{ borderColor: 'var(--gd-border)' }}
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
      {lightboxAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border overflow-hidden max-h-[90vh] flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--gd-border)' }}>
              <span className="text-sm font-semibold truncate">{lightboxAsset.title}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(lightboxAsset)}
                  className="px-3 py-1 rounded-lg border text-xs cursor-pointer flex items-center gap-1"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button type="button" onClick={() => setLightboxAsset(null)} className="p-1 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
              {lightboxAsset.kind === 'image' && lightboxUrl ? (
                <img src={lightboxUrl} alt={lightboxAsset.title} className="max-h-[70vh] w-auto object-contain rounded-lg" />
              ) : lightboxUrl && lightboxAsset.mimeType === 'application/pdf' ? (
                <iframe src={lightboxUrl} title={lightboxAsset.title} className="w-full h-[70vh] rounded-lg" />
              ) : (
                <div className="text-center space-y-2 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{lightboxAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>Click Download above to open this document.</p>
                </div>
              )}
            </div>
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
          if (deleting) await deleteAsset(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
};
