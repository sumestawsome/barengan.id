import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Alert, Badge, Button, Card } from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

const THREE_STEPS = [
  {
    step: '01',
    title: 'Pilih Paket & Kunci Slot',
    description:
      'Pilih langganan favorit, bergabung ke grup terbuka atau ajukan grup baru, lalu kunci 1 slot dengan aman.',
  },
  {
    step: '02',
    title: 'Bayar & Kuota Terkumpul',
    description:
      'Selesaikan pembayaran sesuai waktu hold atau saldo dompet hingga kuota grup terpenuhi penuh.',
  },
  {
    step: '03',
    title: 'Akses di Credential Vault',
    description:
      'Setelah grup aktif, terima undangan atau kredensial akun langsung di Credential Vault tanpa ribet.',
  },
];

const FALLBACK_FEATURED_PRODUCTS = [
  {
    id: 1,
    slug: 'canva-pro-team',
    name: 'Canva Pro Team',
    category_name: 'Desain',
    access_type: 'INVITE',
    starting_price: 15000,
    duration_days: 30,
  },
  {
    id: 2,
    slug: 'netflix-premium-4k',
    name: 'Netflix Premium UHD',
    category_name: 'Hiburan',
    access_type: 'SHARED_LOGIN',
    starting_price: 28000,
    duration_days: 30,
  },
  {
    id: 3,
    slug: 'spotify-family-plan',
    name: 'Spotify Premium Family',
    category_name: 'Musik',
    access_type: 'INVITE',
    starting_price: 18000,
    duration_days: 30,
  },
];

function resolveHomeErrorMessage(err) {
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
      'Terjadi konflik data katalog unggulan. Silakan muat ulang halaman.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk melihat data katalog unggulan ini.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Gagal memuat data produk unggulan dari server.'
  );
}

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState(FALLBACK_FEATURED_PRODUCTS);
  const [featuredError, setFeaturedError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function fetchFeatured() {
      setFeaturedError('');
      try {
        const res = await apiClient.get('/public/products', {
          params: { limit: 6 },
        });
        const json = res?.data;
        const items = json?.data?.data || json?.data || json?.products;
        if (isMounted && Array.isArray(items) && items.length > 0) {
          setFeaturedProducts(items.slice(0, 6));
        }
      } catch (err) {
        if (isMounted) {
          const status = err?.response?.status;
          if (status === 409 || status === 422 || status === 403) {
            const msg = resolveHomeErrorMessage(err);
            setFeaturedError(msg);
            toast.error(msg);
          }
        }
      }
    }

    fetchFeatured();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <PageContainer className="space-y-12 py-6">
      <DynamicSeo
        title="Barengan.id — Patungan Langganan Digital Aman & Transparan"
        description="Patungan akun langganan digital premium dengan sistem reservasi slot, saldo dompet transparan, dan Credential Vault aman."
      />

      {/* Hero Section */}
      <section className="rounded-2xl border border-slate-200 bg-[#023E8A] p-6 text-white shadow-none sm:p-8 md:p-12">
        <div className="max-w-2xl space-y-4">
          <p className="text-sm font-medium tracking-wide text-blue-100">
            Sumestawsome • Reservation-Based Group Buying
          </p>
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl md:text-4xl">
            Patungan Akun Langganan Digital Lebih Aman, Jelas, dan Terjadwal
          </h1>
          <p className="text-sm text-blue-50 sm:text-base">
            Slot dikunci saat checkout, progres grup terpantau jelas, dan akses kredensial baru dibuka saat langganan aktif.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/catalog">
              <Button className="bg-white text-[#023E8A] hover:bg-blue-50">
                Jelajahi Katalog
              </Button>
            </Link>
            <Link to="/register">
              <Button className="border border-white/40 bg-transparent text-white hover:bg-white/10">
                Mulai Patungan
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {featuredError ? (
        <Alert variant="danger" title="Kendala Memuat Paket Populer">
          {featuredError}
        </Alert>
      ) : null}

      {/* Alur 3 Langkah Patungan Aman */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            3 Langkah Patungan Aman di Barengan.id
          </h2>
          <p className="text-sm text-slate-600">
            Alur terstruktur dari reservasi slot hingga aktivasi akses akun.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {THREE_STEPS.map((item) => (
            <Card key={item.step} className="border border-slate-200 p-5 shadow-none sm:p-6">
              <span className="text-sm font-bold text-[#023E8A]">LANGKAH {item.step}</span>
              <h3 className="mt-2 text-lg font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{item.description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Pratinjau Katalog Unggulan */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Paket Populer</h2>
            <p className="text-sm text-slate-600">
              Cek pilihan layanan patungan dengan sistem INVITE maupun SHARED_LOGIN.
            </p>
          </div>
          <Link to="/catalog">
            <Button>Lihat Semua</Button>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product, idx) => (
            <Card
              key={product?.id ?? product?.slug ?? `featured-${idx}`}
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
                  <Button className="w-full">Lihat Paket</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}