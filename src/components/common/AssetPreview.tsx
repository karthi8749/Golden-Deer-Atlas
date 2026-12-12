import React, { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MediaAsset } from '../../types/workspace';

export const AssetPreview: React.FC<{
  asset: MediaAsset;
  className?: string;
}> = ({ asset, className = 'w-full h-36 object-cover' }) => {
  const { getAssetBlobUrl } = useWorkspace();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAssetBlobUrl(asset.id).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [asset.id, getAssetBlobUrl]);

  if (asset.kind === 'image' && url) {
    return <img src={url} alt={asset.title} className={className} />;
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-1.5 text-xs ${className}`}
      style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
    >
      <FileText className="w-6 h-6" style={{ color: 'var(--gd-gold)' }} />
      <span className="px-2 text-center truncate max-w-full">{asset.filename}</span>
    </div>
  );
};
