import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { RotateCcw } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  EmptyState,
  FormField,
  Input,
  Pagination,
  ProductCard,
  Select,
  Skeleton,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import { PageContainer, PageHeader } from '@/components/layout';
import apiClient from '@/lib/apiClient';
import { useCatalogFilterStore } from '@/store/useCatalogFilterStore';

const DEFAULT_CATEGORIES = [{ slug: '', name: 'Semua Kategori' }];

const ACCESS_TYPE_OPTIONS = [
  { value: '', label: 'Semua Tipe Akses' },
  { value: 'INVITE', label: 'Undangan Akun (INVITE)' },
  { value: 'SHARED_LOGIN', label: 'Akun Bersama (SHARED_LOGIN)' },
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
      'Terjadi konflik pemuatan katalog. Silakan muat ulang halaman.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk mengakses data katalog produk.'
    );
  }

  return data?.message || err?.message || 'Gagal memuat katalog produk.';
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
  const [products, setProducts] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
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
          setCatalogError(msg);
          if (status === 409 || status === 422 || status === 403) {
            toast.error(msg);
          }
          setProducts([]);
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
    <PageContainer className="space-y-6 py-6 sm:space-y-8 sm:py-8">
      <DynamicSeo
        title="Katalog Paket Patungan — Barengan.id"
        description="Cari dan filter paket langganan digital berdasarkan kategori dan tipe akses Undangan Akun atau Akun Bersama."
      />

      <PageHeader
        eyebrow="Katalog Produk"
        title="Katalog Langganan"
        subtitle="Pilih produk dan saring berdasarkan kategori maupun metode akses akun."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            leftIcon={<RotateCcw className="h-4 w-4" />}
          >
            Reset Filter
          </Button>
        }
      />

      {catalogError ? (
        <Alert variant="danger" title="Kendala Memuat Katalog">
          {catalogError}
        </Alert>
      ) : null}

      {/* Filter & Pencarian */}
      <Card>
        <CardBody className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <FormField label="Cari Layanan" htmlFor="catalog-search" className="sm:col-span-2 lg:col-span-6">
              <Input
                id="catalog-search"
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Ketik nama aplikasi..."
              />
            </FormField>

            <FormField label="Kategori" htmlFor="catalog-category" className="lg:col-span-3">
              <Select
                id="catalog-category"
                value={categorySlug}
                options={categoryOptions}
                onChange={(e) => setCategorySlug(e.target.value)}
              />
            </FormField>

            <FormField label="Tipe Akses" htmlFor="catalog-access-type" className="lg:col-span-3">
              <Select
                id="catalog-access-type"
                value={accessType}
                options={ACCESS_TYPE_OPTIONS}
                onChange={(e) => setAccessType(e.target.value)}
              />
            </FormField>
          </div>
        </CardBody>
      </Card>

      {/* Grid Produk */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <Card key={idx}>
              <CardBody className="space-y-3 p-5 sm:p-6">
                <Skeleton className="aspect-[4/3] w-full rounded-xl" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </CardBody>
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="Tidak ada produk yang cocok"
          description="Tidak ada produk yang cocok dengan filter saat ini. Coba ubah kata kunci atau reset filter."
          action={
            <Button type="button" onClick={handleReset}>
              Tampilkan Semua Produk
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {products.map((product, idx) => (
            <ProductCard
              key={product?.id ?? product?.slug ?? `product-${idx}`}
              product={product}
              ctaLabel="Lihat Detail & Grup"
            />
          ))}
        </div>
      )}

      {/* Paginasi */}
      {totalPages > 1 ? (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      ) : null}
    </PageContainer>
  );
}
