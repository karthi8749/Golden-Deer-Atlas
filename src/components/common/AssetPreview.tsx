import React, { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, ImageOff } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MediaAsset } from '../../types/workspace';

type PreviewStatus = 'loading' | 'ready' | 'missing' | 'error';

export const AssetPreview: React.FC<{
  asset: MediaAsset;
  className?: string;
}> = ({ asset, className = 'w-full h-36 object-cover' }) => {
  const { getAssetBlobUrl } = useWorkspace();
  const [state, setState] = useState<{
    assetId: string;
    status: PreviewStatus;
    url: string | null;
  }>(() => ({
    assetId: asset.id,
    status: asset.kind === 'image' ? 'loading' : 'ready',
    url: null,
  }));

  useEffect(() => {
    if (asset.kind !== 'image') {
      setState({ assetId: asset.id, status: 'ready', url: null });
      return;
    }

    let active = true;
    setState({ assetId: asset.id, status: 'loading', url: null });

    getAssetBlobUrl(asset.id)
      .then((resolved) => {
        if (!active) return;
        if (resolved) {
          setState({ assetId: asset.id, status: 'ready', url: resolved });
        } else {
          setState({ assetId: asset.id, status: 'missing', url: null });
        }
      })
      .catch(() => {
        if (!active) return;
        setState({ assetId: asset.id, status: 'error', url: null });
      });

    return () => {
      active = false;
    };
  }, [asset.id, asset.kind, getAssetBlobUrl]);

  if (asset.kind !== 'image') {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 text-xs ${className}`}
        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
      >
        <FileText className="w-6 h-6" style={{ color: 'var(--gd-gold-strong)' }} />
        <span className="px-2 text-center truncate max-w-full">{asset.filename}</span>
      </div>
    );
  }

  const isCurrent = state.assetId === asset.id;
  const status: PreviewStatus = isCurrent ? state.status : 'loading';
  const url = isCurrent ? state.url : null;

  if (status === 'ready' && url) {
    return (
      <img
        src={url}
        alt={asset.title || asset.filename}
        className={className}
        onError={() => setState({ assetId: asset.id, status: 'error', url: null })}
      />
    );
  }

  if (status === 'loading') {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 text-xs animate-pulse ${className}`}
        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
        role="status"
        aria-label={`Loading ${asset.title || asset.filename}`}
      >
        <ImageIcon className="w-6 h-6 opacity-60" style={{ color: 'var(--gd-gold-strong)' }} />
        <span className="px-2 text-center truncate max-w-full opacity-75">Loading image...</span>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-1.5 text-xs ${className}`}
      style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
    >
      <ImageOff className="w-6 h-6 opacity-75" style={{ color: 'var(--gd-muted)' }} />
      <span className="px-2 text-center truncate max-w-full">
        {status === 'error' ? 'Preview unavailable' : 'Image not synced'} · {asset.filename}
      </span>
    </div>
  );
};
