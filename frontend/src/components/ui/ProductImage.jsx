import { useState } from 'react';
import { Layers } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Kontainer gambar produk dengan rasio terkunci (tanpa distorsi/stretch)
 * dan fallback clean flat ketika thumbnail belum tersedia atau gagal dimuat.
 */
export default function ProductImage({
  src = null,
  alt = 'Produk Barengan.id',
  categoryName = '',
  aspectClass = 'aspect-[16/10]',
  size = 'md',
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const initialLetter = String(alt || 'B').trim().charAt(0).toUpperCase() || 'B';

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-200 bg-[#F4F6F9] select-none shrink-0',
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
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          aria-label={`Ilustrasi placeholder ${alt}`}
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#EBF3FE] via-[#F4F6F9] to-slate-100 p-3 text-center"
        >
          <span
            className={cn(
              'inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 font-extrabold text-[#023E8A]',
              size === 'sm' ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-lg'
            )}
          >
            {alt ? initialLetter : <Layers className="h-5 w-5" />}
          </span>
          {size !== 'sm' && categoryName ? (
            <span className="max-w-full truncate rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">
              {categoryName}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
