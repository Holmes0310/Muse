"use client";

import { useEffect, useState } from "react";

export function AssetThumbnail({ blob, alt }: { blob: Blob; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const nextUrl = URL.createObjectURL(blob);
    // The URL must become state so React Strict Mode cannot render a revoked URL.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [blob]);

  if (!url) return <div className="h-full w-full animate-pulse bg-white/5" aria-label={`${alt} 加载中`} />;

  // Blob URLs are local browser resources and cannot use next/image optimization.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className="h-full w-full object-cover" />;
}
