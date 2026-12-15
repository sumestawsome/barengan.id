import { useState } from 'react';
import { Layers } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Kontainer thumbnail produk standar global 4:3 dengan object-contain
 * agar karya upload admin tampil utuh tanpa distorsi/crop, plus fallback netral bersih.
 */
export default function ProductImage({
  src = null,
  alt = 'Produk Barengan.id',
  aspectClass = 'aspect-[4/3]',
  size = 'md',
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const initialLetter = String(alt || 'B').trim().charAt(0).toUpperCase() || 'B';

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 select-none shrink-0',
        aspectClass,
        className
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-contain"
        />
      ) : (
        <div
          aria-label={`Thumbnail default ${alt}`}
          className="flex h-full w-full items-center justify-center bg-[#F4F6F9]"
        >
          <span
            className={cn(
              'inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white font-extrabold text-[#023E8A]',
              size === 'sm' ? 'h-12 w-12 text-base' : 'h-14 w-14 text-xl'
            )}
          >
            {alt ? initialLetter : <Layers className="h-6 w-6" />}
          </span>
        </div>
      )}
    </div>
  );
}
