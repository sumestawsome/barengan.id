import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Pagination,
  Select,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';
import { useCatalogFilterStore } from '@/store/useCatalogFilterStore';

const DEFAULT_CATEGORIES = [
  { slug: '', name: 'Semua Kategori' },
  { slug: 'desain', name: 'Desain' },
  { slug: 'hiburan', name: 'Hiburan' },
  { slug: 'produktivitas', name: 'Produktivitas' },
  { slug: 'musik', name: 'Musik' },
  { slug: 'ai-tools', name: 'AI Tools' },
];

const ACCESS_TYPE_OPTIONS = [
  { value: '', label: 'Semua Tipe Akses' },
  { value: 'INVITE', label: 'INVITE (Undangan Email/Akun)' },
  { value: 'SHARED_LOGIN', label: 'SHARED_LOGIN (Akun Bersama)' },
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

function resolveCatalogErrorMessage(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (status === 422 && data?.errors && typeof data.errors === 'object') {
    const firstFieldErrors = Object.values(data.errors).flat().filter(Boolean);
    if (firstFieldErrors.length > 0) {
      return String(firstFieldErrors[0]);
    }
  }

  if (status === 409) {
    return (
      data?.message ||
      'Terjadi konflik data katalog. Silakan muat ulang halaman.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk mengakses katalog ini.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Gagal memuat data katalog dari server.'
  );
}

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
  const [prevSearch, setPrevSearch] = useState(search);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  if (prevSearch !== search) {
    setPrevSearch(search);
    setSearchDraft(search);
  }

  const categoryOptions = useMemo(
    () =>
      categories.map((cat) => ({
        value: cat.slug ?? '',
        label: cat.name,
      })),
    [categories]
  );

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
        const res = await apiClient.get('/public/categories');
        const json = res?.data;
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
      setCatalogError('');
      try {
        const params = { page };
        if (search) params.search = search;
        if (categorySlug) params.category = categorySlug;
        if (accessType) params.access_type = accessType;

        const res = await apiClient.get('/public/products', { params });
        const json = res?.data;

        const rawItems = json?.data?.data || json?.data || json?.products || [];
        const items = Array.isArray(rawItems) ? rawItems : [];
        const lastPage = json?.data?.last_page || json?.meta?.last_page || 1;

        if (isMounted) {
          setProducts(items);
          setTotalPages(Math.max(1, Number(lastPage) || 1));
        }
      } catch (err) {
        if (isMounted) {
          const msg = resolveCatalogErrorMessage(err);
          const status = err?.response?.status;
          if (status === 409 || status === 422 || status === 403) {
            setCatalogError(msg);
            toast.error(msg);
          }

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
    setPrevSearch('');
    resetFilters();
  };

  return (
    <PageContainer className="space-y-6 py-6">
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

      {catalogError ? (
        <Alert variant="danger" title="Kendala Memuat Katalog">
          {catalogError}
        </Alert>
      ) : null}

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
            <Select
              id="catalog-category"
              value={categorySlug}
              options={categoryOptions}
              onChange={(e) => setCategorySlug(e.target.value)}
            />
          </FormField>

          <FormField label="Tipe Akses" htmlFor="catalog-access-type">
            <Select
              id="catalog-access-type"
              value={accessType}
              options={ACCESS_TYPE_OPTIONS}
              onChange={(e) => setAccessType(e.target.value)}
            />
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
          {products.map((product, idx) => (
            <Card
              key={product?.id ?? product?.slug ?? `product-${idx}`}
              className="flex flex-col justify-between border border-slate-200 p-4 shadow-none sm:p-5"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{product.access_type}</Badge>
                  <span className="text-xs text-slate-500">{product.category_name}</span>
                </div>
                <h3 className="break-words text-lg font-semibold text-slate-900">
                  {product.name}
                </h3>
                <p className="text-sm text-slate-600">
                  Mulai Rp {Number(product.starting_price || 0).toLocaleString('id-ID')} /{' '}
                  {product.duration_days || 30} hari
                </p>
              </div>
              <div className="mt-4">
                <Link to={`/products/${product.slug}`}>
                  <Button className="w-full">Lihat Detail &amp; Grup</Button>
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
    </PageContainer>
  );
}