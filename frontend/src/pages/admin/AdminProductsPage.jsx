import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card, { CardBody } from '../../components/ui/Card';
import Input from '../../components/ui/Input';

const SEED_PRODUCTS = [
  { id: 1, name: 'Netflix UHD Slot', category: 'Streaming', status: 'PUBLISHED' },
  { id: 2, name: 'Figma Organization Seat', category: 'Productivity', status: 'DRAFT' },
];

const FILTER_OPTIONS = ['ALL', 'DRAFT', 'PUBLISHED'];

export default function AdminProductsPage() {
  const [productItems] = useState(SEED_PRODUCTS);
  const [activeStatus, setActiveStatus] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const visibleProducts = useMemo(() => {
    return productItems.filter((product) => {
      const statusMatch =
        activeStatus === 'ALL' || product.status === activeStatus;
      const nameMatch = product.name
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      return statusMatch && nameMatch;
    });
  }, [productItems, activeStatus, searchTerm]);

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
          <Button type="button">Tambah Produk</Button>
        </Link>
      </div>

      <Card>
        <CardBody>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((filterKey) => (
              <Button
                key={filterKey}
                type="button"
                variant={activeStatus === filterKey ? 'primary' : 'secondary'}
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

          <div className="divide-y divide-slate-200">
            {visibleProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="font-medium text-slate-900">{product.name}</p>
                  <p className="text-xs text-slate-500">{product.category}</p>
                </div>

                <div className="flex items-center gap-3">
                  <Badge
                    variant={product.status === 'PUBLISHED' ? 'success' : 'warning'}
                  >
                    {product.status}
                  </Badge>
                  <Link to={`/admin/products/${product.id}/edit`}>
                    <Button type="button" variant="secondary">
                      Edit
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}