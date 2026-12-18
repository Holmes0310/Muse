"use client";
import Image from 'next/image';
import { Link2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { InspirationAsset } from '@/lib/inspiration/types';
import { AssetThumbnail } from './AssetThumbnail';
import { isAllowedImageUrl } from '@/lib/inspiration/linkUrls';
import type { LibrarySource } from '@/lib/inspiration/types';
import { resolveAssetFile } from '@/lib/inspiration/directory';

export function ReferenceCover({ asset, source }: { asset: InspirationAsset; source?: LibrarySource | null }) {
  const [failed, setFailed] = useState(false);
  const [resolvedOriginal, setResolvedOriginal] = useState<Blob | null>(null);
  const name = asset.displayName || asset.linkTitle || asset.fileName;
  useEffect(() => {
    if (asset.originalBlob || !source?.directoryHandle || asset.kind === 'link') return;
    let cancelled = false;
    void resolveAssetFile(source.directoryHandle, asset.relativePath).then((file) => { if (!cancelled) setResolvedOriginal(file); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [asset, source]);
  if (asset.kind !== 'link' && asset.originalBlob) return <AssetThumbnail blob={asset.originalBlob} alt={name} />;
  if (asset.kind !== 'link' && resolvedOriginal) return <AssetThumbnail blob={resolvedOriginal} alt={name} />;
  if (asset.kind !== 'link') return <AssetThumbnail blob={asset.thumbnailBlob} alt={name} />;
  if (resolvedOriginal) return <AssetThumbnail blob={resolvedOriginal} alt={name} />;
  if (asset.previewImageUrl && isAllowedImageUrl(asset.previewImageUrl) && !failed) return <Image unoptimized width={640} height={480} src={asset.previewImageUrl} alt={name} onError={() => setFailed(true)} className="h-full w-full object-contain" />;
  return <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-white/5 p-4 text-center"><Link2 className="text-zinc-500" size={28} /><p className="line-clamp-2 text-sm text-zinc-200">{name}</p><span className="text-xs text-zinc-500">网页参考</span></div>;
}
