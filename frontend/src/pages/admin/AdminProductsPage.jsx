import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import {
  useAdminProducts,
  usePublishAdminProduct,
} from '@/features/admin-master/hooks';

const FILTER_OPTIONS = ['ALL', 'DRAFT', 'PUBLISHED'];

export default function AdminProductsPage() {
  const { data: productItems = [], isLoading } = useAdminProducts();
  const publishProduct = usePublishAdminProduct();
  const [activeStatus, setActiveStatus] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const visibleProducts = useMemo(() => {
    return productItems.filter((product) => {
      const productStatus = String(
        product.publish_status || 'DRAFT'
      ).toUpperCase();
      const statusMatch =
        activeStatus === 'ALL' || productStatus === activeStatus;
      const nameMatch = String(product.name || '')
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      return statusMatch && nameMatch;
    });
  }, [productItems, activeStatus, searchTerm]);

  const handlePublish = async (productId) => {
    await publishProduct.mutateAsync(productId);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daftar Produk</h1>
          <p className="text-sm text-slate-500">
            Kelola katalog produk dan status publikasi
          </p>
        </div>
        <Link to="/admin/products/new">
          <Button type="button" className="shadow-none">
            Tambah Produk
          </Button>
        </Link>
      </div>

      <Card className="shadow-none">
        <CardBody>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((filterKey) => (
              <Button
                key={filterKey}
                type="button"
                variant={activeStatus === filterKey ? 'primary' : 'secondary'}
                className="shadow-none"
                onClick={() => setActiveStatus(filterKey)}
              >
                {filterKey}
              </Button>
            ))}

            <div className="ml-auto w-64">
              <Input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Cari nama produk..."
              />
            </div>
          </div>

          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Memuat produk...</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {visibleProducts.map((product) => {
                const statusLabel = String(
                  product.publish_status || 'DRAFT'
                ).toUpperCase();
                const categoryLabel =
                  typeof product.category === 'string'
                    ? product.category
                    : product.category?.name || '-';

                return (
                  <div
                    key={product.id}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{product.name}</p>
                      <p className="text-xs text-slate-500">{categoryLabel}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={statusLabel === 'PUBLISHED' ? 'success' : 'warning'}
                      >
                        {statusLabel}
                      </Badge>
                      {statusLabel !== 'PUBLISHED' && (
                        <Button
                          type="button"
                          className="shadow-none"
                          onClick={() => handlePublish(product.id)}
                          disabled={publishProduct.isPending}
                        >
                          Publish
                        </Button>
                      )}
                      <Link to={`/admin/products/${product.id}/edit`}>
                        <Button
                          type="button"
                          variant="secondary"
                          className="shadow-none"
                        >
                          Edit
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
