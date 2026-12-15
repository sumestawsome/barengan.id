import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CreditCard,
  Eye,
  KeyRound,
  Layers,
  PackageCheck,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Accordion, Alert, Button, Card, CardBody, ProductCard, Skeleton } from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import HeroPatunganIllustration from '@/components/home/HeroPatunganIllustration';
import { PageContainer, SectionHeader } from '@/components/layout';
import apiClient from '@/lib/apiClient';

const VALUE_PROPOSITIONS = [
  {
    icon: Wallet,
    title: 'Berbagi Biaya Langganan',
    description:
      'Patungan slot resmi membuat biaya langganan layanan digital lebih ringan dan terukur setiap periode.',
  },
  {
    icon: Layers,
    title: 'Slot Patungan Terorganisasi',
    description:
      'Setiap pesanan mengunci slot kuota secara terjadwal sehingga jumlah anggota tetap sesuai kapasitas paket.',
  },
  {
    icon: Eye,
    title: 'Progres Grup Transparan',
    description:
      'Pantau langsung jumlah slot yang sudah lunas, tertahan, dan sisa kuota sebelum grup diaktifkan.',
  },
  {
    icon: ShieldCheck,
    title: 'Akses Langganan Terkelola',
    description:
      'Status undangan maupun kredensial akun bersama tersedia rapi di Credential Vault saat grup aktif.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: PackageCheck,
    title: 'Pilih Paket',
    description:
      'Temukan layanan digital yang kamu butuhkan di katalog, pilih durasi paket, lalu gabung grup terbuka atau ajukan grup baru.',
  },
  {
    step: '02',
    icon: CreditCard,
    title: 'Bayar dan Gabung',
    description:
      'Kunci slot dengan menyelesaikan pembayaran melalui transfer bank manual atau saldo dompet sebelum batas waktu hold berakhir.',
  },
  {
    step: '03',
    icon: KeyRound,
    title: 'Nikmati Akses setelah Grup Aktif',
    description:
      'Begitu seluruh slot grup terpenuhi dan diverifikasi admin, terima undangan email atau buka kredensial langsung di Credential Vault.',
  },
];

const GENERAL_FAQ_FALLBACK = [
  {
    id: 'general-1',
    title: 'Bagaimana cara bergabung ke grup patungan di Barengan.id?',
    content:
      'Pilih layanan di halaman Katalog, tentukan paket durasi yang diinginkan, lalu tekan Gabung Grup Ini pada grup berstatus Terbuka (OPEN) atau pilih Ajukan Grup Baru.',
  },
  {
    id: 'general-2',
    title: 'Apa perbedaan metode akses INVITE dan SHARED_LOGIN?',
    content:
      'Pada paket INVITE, admin mengirimkan undangan resmi ke alamat email akun pribadimu. Pada paket SHARED_LOGIN, anggota menerima kredensial akun bersama yang dibedakan per profil melalui Credential Vault.',
  },
  {
    id: 'general-3',
    title: 'Bagaimana jika kuota grup tidak penuh sampai batas waktu berakhir?',
    content:
      'Jika grup gagal memenuhi kuota atau dibatalkan sebelum aktif, dana pembayaran otomatis dikembalikan 100% ke saldo dompet Barengan.id untuk digunakan pada grup lainnya.',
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
  const navigate = useNavigate();
  const location = useLocation();

  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [isFeaturedLoading, setIsFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState('');

  const [faqItems, setFaqItems] = useState(GENERAL_FAQ_FALLBACK);
  const [isFaqLoading, setIsFaqLoading] = useState(true);

  useEffect(() => {
    if (location.hash === '#cara-kerja') {
      const targetEl = document.getElementById('cara-kerja');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  useEffect(() => {
    let isMounted = true;

    async function fetchLandingData() {
      setIsFeaturedLoading(true);
      setFeaturedError('');

      try {
        const res = await apiClient.get('/public/products', {
          params: { limit: 6 },
        });
        const json = res?.data;
        const items = json?.data?.data || json?.data || json?.products || [];
        if (isMounted && Array.isArray(items)) {
          setFeaturedProducts(items.slice(0, 6));
        }
      } catch (err) {
        if (isMounted) {
          const status = err?.response?.status;
          if (status === 409 || status === 422 || status === 403) {
            const msg = resolveHomeErrorMessage(err);
            setFeaturedError(msg);
            toast.error(msg);
          } else {
            setFeaturedError('Data produk belum dapat dimuat dari server saat ini.');
          }
        }
      } finally {
        if (isMounted) setIsFeaturedLoading(false);
      }
    }

    async function fetchFaqs() {
      setIsFaqLoading(true);
      try {
        const res = await apiClient.get('/public/faqs');
        const list = res?.data?.data || res?.data || [];
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setFaqItems(
            list.slice(0, 6).map((item, idx) => ({
              id: item?.id ?? `api-faq-${idx}`,
              title: item?.question || 'Pertanyaan Umum',
              content: item?.answer || '-',
            }))
          );
        }
      } catch {
        // Pertahankan FAQ panduan umum bawaan bila endpoint belum tersedia
      } finally {
        if (isMounted) setIsFaqLoading(false);
      }
    }

    fetchLandingData();
    fetchFaqs();
    return () => {
      isMounted = false;
    };
  }, []);

  const scrollToHowItWorks = () => {
    const targetEl = document.getElementById('cara-kerja');
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    navigate('/#cara-kerja', { replace: true });
  };

  return (
    <PageContainer className="space-y-14 py-6 sm:py-10">
      <DynamicSeo
        title="Barengan.id — Patungan Langganan Digital Aman & Transparan"
        description="Barengan.id membantu kamu berbagi biaya langganan digital dengan sistem reservasi slot grup yang teratur dan transparan."
      />

      {/* Hero Section (2 Kolom Desktop) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-none sm:p-8 lg:p-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#EBF3FE] px-3 py-1 text-xs font-semibold text-[#023E8A]">
              <Users className="h-3.5 w-3.5 shrink-0" />
              Platform Patungan Langganan Digital
            </span>

            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
              Langganan favorit, lebih hemat kalau barengan.
            </h1>

            <div className="space-y-2 text-sm leading-relaxed sm:text-base">
              <p className="font-medium text-slate-800">
                Ingin menikmati layanan premium, tetapi biaya langganan sendiri terasa mahal?
              </p>
              <p className="text-slate-600">
                Barengan.id membantu kamu berbagi biaya langganan dengan sistem patungan yang lebih teratur dan transparan.
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Button
                type="button"
                size="lg"
                onClick={() => navigate('/catalog')}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Jelajahi Katalog
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={scrollToHowItWorks}
              >
                Pelajari Cara Kerja
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroPatunganIllustration />
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="space-y-6">
        <SectionHeader
          eyebrow="Keunggulan Sistem"
          title="Dirancang untuk Patungan yang Rapi dan Terukur"
          subtitle="Setiap tahapan grup dikelola jelas mulai dari reservasi slot hingga aktivasi akses."
          className="mb-0"
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPOSITIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="h-full">
                <CardBody className="space-y-3 p-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF3FE] text-[#023E8A]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {item.description}
                  </p>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Cara Kerja (How It Works) */}
      <section id="cara-kerja" className="scroll-mt-24 space-y-6">
        <SectionHeader
          eyebrow="Cara Kerja"
          title="3 Langkah Sederhana Patungan di Barengan.id"
          subtitle="Alur terstruktur dari pemilihan paket, pembayaran slot, hingga aktivasi grup bersama."
          className="mb-0"
        />

        <div className="grid gap-4 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="h-full">
                <CardBody className="space-y-3.5 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#EBF3FE] px-3 py-1 text-xs font-bold tracking-wide text-[#023E8A] tabular-nums">
                      LANGKAH {item.step}
                    </span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-[#F4F6F9] text-[#023E8A]">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Paket Populer */}
      <section className="space-y-6">
        <SectionHeader
          eyebrow="Katalog Layanan"
          title="Paket Populer"
          subtitle="Pilih langganan digital dengan metode akses INVITE atau SHARED_LOGIN."
          actions={
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/catalog')}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Lihat Semua Paket
            </Button>
          }
          className="mb-0"
        />

        {featuredError ? (
          <Alert variant="danger" title="Kendala Memuat Paket Populer">
            {featuredError}
          </Alert>
        ) : null}

        {isFeaturedLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <Card key={idx}>
                <CardBody className="space-y-3 p-5">
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </CardBody>
              </Card>
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <Card>
            <CardBody className="p-8 text-center text-sm text-slate-600">
              Belum ada produk yang dipublikasikan di katalog saat ini.
            </CardBody>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product, idx) => (
              <ProductCard
                key={product?.id ?? product?.slug ?? `featured-${idx}`}
                product={product}
                ctaLabel="Lihat Paket"
              />
            ))}
          </div>
        )}
      </section>

      {/* FAQ Section */}
      <section id="faq" className="scroll-mt-24 space-y-6">
        <SectionHeader
          eyebrow="Tanya Jawab"
          title="Pertanyaan yang Sering Diajukan"
          subtitle="Informasi singkat seputar alur patungan, verifikasi pembayaran, dan aturan saldo dompet."
          className="mb-0"
        />

        {isFaqLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : (
          <Accordion items={faqItems} defaultOpenIds={[faqItems[0]?.id]} />
        )}
      </section>

      {/* Final CTA */}
      <section className="rounded-2xl border border-[#023E8A]/15 bg-[#023E8A] p-6 text-white sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-xl font-bold leading-snug sm:text-2xl">
              Siap mulai patungan langganan digital secara lebih teratur?
            </h2>
            <p className="text-sm text-blue-100">
              Telusuri daftar produk aktif, periksa kapasitas grup terbuka, dan kunci slot pilihanmu melalui katalog.
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={() => navigate('/catalog')}
            className="bg-white text-[#023E8A] hover:bg-blue-50 active:bg-blue-100 shrink-0"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Jelajahi Katalog
          </Button>
        </div>
      </section>
    </PageContainer>
  );
}
