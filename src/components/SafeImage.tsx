import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { safeImageUrl } from '../utils/format';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeImageUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#f1f3f6] text-[#6b7280] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Layers className="w-8 h-8 stroke-[1.5] mb-2 text-[#9ca3af]" />
        {fallbackLabel && <span className="text-xs font-medium px-3 text-center line-clamp-2">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
