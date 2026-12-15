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
      <CardBody className="flex h-full flex-col justify-between gap-4 p-4 sm:p-5">
        <div className="min-w-0 space-y-3.5">
          <ProductImage
            src={info.thumbnailUrl}
            alt={info.name}
            categoryName={info.categoryName}
            aspectClass="aspect-[16/10]"
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {info.primaryAccessType ? (
                  <Badge variant="primary">{info.primaryAccessType}</Badge>
                ) : (
                  <Badge variant="neutral">Belum Ada Paket</Badge>
                )}
              </div>
              <span className="text-xs font-medium text-slate-500 truncate max-w-[140px]">
                {info.categoryName}
              </span>
            </div>

            <h3 className="break-words text-base font-bold text-slate-900 sm:text-lg">
              {info.name}
            </h3>

            {info.shortDescription ? (
              <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                {info.shortDescription}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-3">
          {info.hasActivePlans && info.startingPrice !== null ? (
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  Mulai dari
                </span>
                <p className="text-base font-extrabold tabular-nums text-[#023E8A]">
                  {formatRupiah(info.startingPrice)}
                  {info.durationDays ? (
                    <span className="text-xs font-medium text-slate-500">
                      {' '}
                      / {info.durationDays} hari
                    </span>
                  ) : null}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 border border-slate-200 tabular-nums">
                <Users className="h-3 w-3 text-[#023E8A]" />
                {info.activePlansCount} paket
              </span>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-600">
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
