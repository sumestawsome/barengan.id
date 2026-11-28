import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, FormField, Input, Pagination } from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import { useCatalogFilterStore } from '@/store/useCatalogFilterStore';

const DEFAULT_CATEGORIES = [
  { slug: '', name: 'Semua Kategori' },
  { slug: 'desain', name: 'Desain' },
  { slug: 'hiburan', name: 'Hiburan' },
  { slug: 'produktivitas', name: 'Produktivitas' },
  { slug: 'musik', name: 'Musik' },
  { slug: 'ai-tools', name: 'AI Tools' },
];

const FALLBACK_PRODUCTS = [
  {
    id: 1,
    slug: 'canva-pro-team',
    name: 'Canva Pro Team',
    category_slug: 'desain',
    category_name: 'Desain',
    access_type: 'INVITE',
    starting_price: 15000,
    duration_days: 30,
  },
  {
    id: 2,
    slug: 'netflix-premium-4k',
    name: 'Netflix Premium UHD',
    category_slug: 'hiburan',
    category_name: 'Hiburan',
    access_type: 'SHARED_LOGIN',
    starting_price: 28000,
    duration_days: 30,
  },
  {
    id: 3,
    slug: 'spotify-family-plan',
    name: 'Spotify Premium Family',
    category_slug: 'musik',
    category_name: 'Musik',
    access_type: 'INVITE',
    starting_price: 18000,
    duration_days: 30,
  },
  {
    id: 4,
    slug: 'capcut-pro',
    name: 'CapCut Pro',
    category_slug: 'produktivitas',
    category_name: 'Produktivitas',
    access_type: 'SHARED_LOGIN',
    starting_price: 16000,
    duration_days: 30,
  },
];

export default function CatalogPage() {
  const {
    search,
    categorySlug,
    accessType,
    page,
    setSearch,
    setCategorySlug,
    setAccessType,
    setPage,
    resetFilters,
  } = useCatalogFilterStore();

  const [searchDraft, setSearchDraft] = useState(search);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchDraft !== search) {
        setSearch(searchDraft);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchDraft, search, setSearch]);

  useEffect(() => {
    let isMounted = true;

    async function fetchCategories() {
      try {
        const res = await fetch('/api/v1/public/categories');
        if (!res.ok) return;
        const json = await res.json();
        const list = json?.data || json?.categories;
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setCategories([{ slug: '', name: 'Semua Kategori' }, ...list]);
        }
      } catch {
        // Gunakan kategori bawaan bila endpoint belum tersedia
      }
    }

    fetchCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchProducts() {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (categorySlug) params.set('category', categorySlug);
        if (accessType) params.set('access_type', accessType);
        params.set('page', String(page));

        const res = await fetch(`/api/v1/public/products?${params.toString()}`);
        if (!res.ok) throw new Error('API unavailable');
        const json = await res.json();

        const items = json?.data?.data || json?.data || json?.products || [];
        const lastPage = json?.data?.last_page || json?.meta?.last_page || 1;

        if (isMounted) {
          setProducts(items);
          setTotalPages(Math.max(1, Number(lastPage) || 1));
        }
      } catch {
        if (isMounted) {
          const filtered = FALLBACK_PRODUCTS.filter((item) => {
            const matchSearch =
              !search || item.name.toLowerCase().includes(search.toLowerCase());
            const matchCat = !categorySlug || item.category_slug === categorySlug;
            const matchAccess = !accessType || item.access_type === accessType;
            return matchSearch && matchCat && matchAccess;
          });
          setProducts(filtered);
          setTotalPages(1);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchProducts();
    return () => {
      isMounted = false;
    };
  }, [search, categorySlug, accessType, page]);

  const handleReset = () => {
    setSearchDraft('');
    resetFilters();
  };

  return (
    <div className="space-y-6 py-6">
      <DynamicSeo
        title="Katalog Paket Patungan — Barengan.id"
        description="Cari dan filter paket langganan digital berdasarkan kategori dan tipe akses INVITE atau SHARED_LOGIN."
      />

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Katalog Langganan</h1>
          <p className="text-sm text-slate-600">
            Pilih produk dan saring berdasarkan kategori maupun metode akses akun.
          </p>
        </div>
        <Button onClick={handleReset}>Reset Filter</Button>
      </div>

      {/* Filter & Pencarian */}
      <Card className="border border-slate-200 p-4 shadow-none">
        <div className="grid gap-4 md:grid-cols-3">
          <FormField label="Cari Layanan" htmlFor="catalog-search">
            <Input
              id="catalog-search"
              type="text"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Ketik nama aplikasi..."
            />
          </FormField>

          <FormField label="Kategori" htmlFor="catalog-category">
            <Input
              as="select"
              id="catalog-category"
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.slug || 'all'} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </Input>
          </FormField>

          <FormField label="Tipe Akses" htmlFor="catalog-access-type">
            <Input
              as="select"
              id="catalog-access-type"
              value={accessType}
              onChange={(e) => setAccessType(e.target.value)}
            >
              <option value="">Semua Tipe Akses</option>
              <option value="INVITE">INVITE (Undangan Email/Akun)</option>
              <option value="SHARED_LOGIN">SHARED_LOGIN (Akun Bersama)</option>
            </Input>
          </FormField>
        </div>
      </Card>

      {/* Grid Produk */}
      {isLoading ? (
        <Card className="border border-slate-200 p-8 text-center text-sm text-slate-600 shadow-none">
          Memuat katalog produk...
        </Card>
      ) : products.length === 0 ? (
        <Card className="border border-slate-200 p-8 text-center shadow-none">
          <p className="text-sm font-medium text-slate-700">
            Tidak ada produk yang cocok dengan filter saat ini.
          </p>
          <div className="mt-4">
            <Button onClick={handleReset}>Tampilkan Semua Produk</Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card
              key={product.id ?? product.slug}
              className="flex flex-col justify-between border border-slate-200 p-5 shadow-none"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge>{product.access_type}</Badge>
                  <span className="text-xs text-slate-500">{product.category_name}</span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{product.name}</h3>
                <p className="text-sm text-slate-600">
                  Mulai Rp {Number(product.starting_price || 0).toLocaleString('id-ID')} /{' '}
                  {product.duration_days || 30} hari
                </p>
              </div>
              <div className="mt-4">
                <Link to={`/products/${product.slug}`}>
                  <Button className="w-full">Lihat Detail & Grup</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Paginasi */}
      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={(nextPage) => setPage(nextPage)}
      />
    </div>
  );
}