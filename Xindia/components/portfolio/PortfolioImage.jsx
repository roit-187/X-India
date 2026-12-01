'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveImageUrl } from '@/lib/image';

export default function PortfolioImage({
  src,
  alt = '',
  className = '',
  placeholderLabel = 'Image not provided',
  showPlaceholderText = true,
  fallbackSources = [],
  fallback,
  ...imageProps
}) {
  const [failedUrls, setFailedUrls] = useState([]);
  const imageRef = useRef(null);
  const imageUrl = resolveImageUrl(src);
  const candidates = [imageUrl, ...fallbackSources.map((source) => resolveImageUrl(source))];
  const activeUrl = candidates.find((url) => url && !failedUrls.includes(url));
  const handleImageError = useCallback(() => {
    setFailedUrls((previous) => previous.includes(activeUrl) ? previous : [...previous, activeUrl]);
  }, [activeUrl]);

  useEffect(() => {
    setFailedUrls((previous) => previous.length ? [] : previous);
  }, [imageUrl]);

  useEffect(() => {
    // A server-rendered image can fail before React attaches the error handler.
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth === 0) handleImageError();
  }, [handleImageError]);

  if (!activeUrl) {
    return fallback ?? (
      <div
        className={`portfolio-media-placeholder ${className}`.trim()}
        role="img"
        aria-label={alt || placeholderLabel}
      >
        <ImageOff size={22} aria-hidden="true" />
        {showPlaceholderText && <span>{placeholderLabel}</span>}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...imageProps}
      key={activeUrl}
      ref={imageRef}
      src={activeUrl}
      alt={alt}
      className={className}
      onError={handleImageError}
    />
  );
}
