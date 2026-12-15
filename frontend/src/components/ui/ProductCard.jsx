import { useNavigate } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
import { formatRupiah, normalizeProductSummary } from '@/lib/productPresentation';
import { cn } from '@/lib/cn';
import Badge from './Badge';
import Button from './Button';
import Card, { CardBody } from './Card';
import ProductImage from './ProductImage';

/**
 * Kartu produk katalog & beranda yang menampilkan data aktual API secara konsisten
 * tanpa elemen interaktif bersarang (<Link><Button>) dan tanpa harga fiktif.
 */
export default function ProductCard({
  product,
  ctaLabel = 'Lihat Detail & Grup',
  className = '',
}) {
  const navigate = useNavigate();
  const info = normalizeProductSummary(product);

  const handleOpenDetail = () => {
    if (info.slug) {
      navigate(`/products/${encodeURIComponent(info.slug)}`);
    }
  };

  return (
    <Card
      className={cn(
        'flex h-full flex-col justify-between overflow-hidden transition-colors duration-150 hover:border-slate-300',
        className
      )}
    >
      <CardBody className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0 space-y-4">
          <ProductImage
            src={info.thumbnailUrl}
            alt={info.name}
            aspectClass="aspect-[4/3]"
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {info.primaryAccessLabel ? (
                  <Badge variant="primary">{info.primaryAccessLabel}</Badge>
                ) : (
                  <Badge variant="neutral">Belum Ada Paket</Badge>
                )}
              </div>
              <span className="max-w-[150px] truncate text-xs font-medium text-slate-500">
                {info.categoryName}
              </span>
            </div>

            <h3 className="line-clamp-2 break-words text-base font-bold leading-snug text-slate-900 sm:text-lg">
              {info.name}
            </h3>

            {info.shortDescription ? (
              <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {info.shortDescription}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-3.5">
          {info.hasActivePlans && info.startingPrice !== null ? (
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  Mulai dari
                </span>
                <p className="text-base font-extrabold tabular-nums text-[#023E8A] sm:text-lg">
                  {formatRupiah(info.startingPrice)}
                  {info.durationDays ? (
                    <span className="text-xs font-medium text-slate-500">
                      {' '}
                      / {info.durationDays} hari
                    </span>
                  ) : null}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium tabular-nums text-slate-600">
                <Users className="h-3.5 w-3.5 text-[#023E8A]" />
                {info.activePlansCount} paket
              </span>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs text-slate-600">
              Belum ada paket aktif untuk produk ini.
            </div>
          )}

          <Button
            type="button"
            variant={info.hasActivePlans ? 'primary' : 'outline'}
            fullWidth
            onClick={handleOpenDetail}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            {ctaLabel}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
