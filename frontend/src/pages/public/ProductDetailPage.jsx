import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  Countdown,
  EmptyState,
  Heading,
  ProgressBar,
  Skeleton,
  StatusBadge,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import { useProductDetail } from '@/features/catalog/hooks';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function resolveProductDetailErrorMessage(err) {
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
      'Terjadi konflik data produk atau grup. Muat ulang halaman lalu coba kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk melihat detail produk ini.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Detail paket patungan tidak dapat dimuat.'
  );
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const setPendingIntent = useGuestCheckoutStore((s) => s.setPendingIntent);

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useProductDetail(slug);

  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [openFaqIds, setOpenFaqIds] = useState([]);

  const plans = useMemo(() => {
    const list = Array.isArray(product?.plans) ? product.plans : [];
    return list.filter((plan) => plan.is_active !== false);
  }, [product]);

  const activePlan = useMemo(() => {
    if (!plans.length) return null;
    if (selectedPlanId !== null) {
      const matched = plans.find((p) => Number(p.id) === Number(selectedPlanId));
      if (matched) return matched;
    }
    return plans[0];
  }, [plans, selectedPlanId]);

  const openGroups = useMemo(() => {
    const groups = Array.isArray(activePlan?.groups) ? activePlan.groups : [];
    return groups.filter((group) => group.status === 'OPEN');
  }, [activePlan]);

  const toggleFaq = (id) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAction = (mode, groupId = null) => {
    if (!product || !activePlan) return;

    const targetUrl = groupId
      ? `/checkout?product=${encodeURIComponent(product.slug)}&plan=${encodeURIComponent(
          activePlan.id
        )}&group=${encodeURIComponent(groupId)}&mode=${mode}`
      : `/checkout?product=${encodeURIComponent(product.slug)}&plan=${encodeURIComponent(
          activePlan.id
        )}&mode=${mode}`;

    setPendingIntent({
      intentMode: mode,
      productSlug: product.slug,
      planId: activePlan.id,
      groupId,
      returnUrl: targetUrl,
    });

    navigate(targetUrl);
  };

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <DynamicSeo title="Detail Produk — Barengan.id" />
        <Skeleton className="h-10 w-44 rounded-xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError || !product) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Produk Tidak Ditemukan — Barengan.id" />
        <EmptyState
          title="Produk tidak ditemukan"
          description={resolveProductDetailErrorMessage(error)}
          action={
            <Button type="button" onClick={() => navigate('/catalog')}>
              Kembali ke Katalog
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const accessType = activePlan?.access_type || product?.access_type || 'INVITE';
  const categoryName = product.category?.name || product.category_name;
  const faqs = Array.isArray(product.faqs) ? product.faqs : [];

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo
        title={product.meta_title || `${product.name} — Barengan.id`}
        description={
          product.meta_description ||
          product.short_description ||
          `Gabung grup patungan ${product.name} dengan harga hemat.`
        }
        ogImage={product.thumbnail_url}
        image={product.thumbnail_url}
        slug={product.slug}
      />

      {/* Breadcrumb & Tombol Kembali */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs text-slate-500"
          >
            <Link to="/catalog" className="hover:text-[#023E8A] hover:underline">
              Katalog
            </Link>
            <span>/</span>
            <span>{categoryName || 'Langganan'}</span>
            <span>/</span>
            <span className="break-words font-medium text-slate-800">{product.name}</span>
          </nav>

          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/catalog')}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali ke Katalog
          </Button>
        </div>
        <Badge>{accessType}</Badge>
      </div>

      {/* Header Produk + Thumbnail + Panduan */}
      <Card className="border border-slate-200 shadow-none">
        <CardBody className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{accessType}</Badge>
                {categoryName ? (
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-medium text-slate-700">
                    {categoryName}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  Auto-refresh slot tiap 15 detik
                </span>
              </div>

              <Heading as="h1" className="break-words text-xl font-bold text-slate-900 sm:text-2xl md:text-3xl">
                {product.name}
              </Heading>

              {product.short_description ? (
                <Text className="break-words text-sm font-medium text-slate-700">
                  {product.short_description}
                </Text>
              ) : null}

              {product.description ? (
                <Text className="break-words text-sm leading-relaxed text-slate-600">
                  {product.description}
                </Text>
              ) : null}
            </div>

            {product.thumbnail_url ? (
              <img
                src={product.thumbnail_url}
                alt={product.name}
                className="h-24 w-24 shrink-0 rounded-xl border border-slate-200 object-cover sm:h-28 sm:w-28"
              />
            ) : (
              <div
                aria-label="Placeholder thumbnail produk"
                className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#023E8A]"
              >
                <Layers className="h-8 w-8" />
              </div>
            )}
          </div>

          {/* Panduan Penggunaan & Tipe Akses */}
          <div className="grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#023E8A]" />
                <Heading as="h2" className="text-sm font-semibold text-slate-900">
                  Tipe Akses: {accessType}
                </Heading>
              </div>
              <Text className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {accessType === 'INVITE'
                  ? 'Akses diberikan melalui undangan resmi ke akun/email peserta setelah kuota grup terpenuhi dan paket diaktifkan.'
                  : 'Akses diberikan melalui kredensial bersama di Credential Vault dengan aturan penggunaan slot/profil yang jelas.'}
              </Text>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 shrink-0 text-[#023E8A]" />
                <Heading as="h2" className="text-sm font-semibold text-slate-900">
                  Panduan Penggunaan (Usage Guide)
                </Heading>
              </div>
              <Text className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                {product.usage_guide ||
                  'Setelah pembayaran dikonfirmasi dan grup aktif, kredensial atau undangan tersedia di menu Credential Vault.'}
              </Text>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Pilihan Paket */}
      <div className="space-y-3">
        <Heading as="h2" className="text-lg font-bold text-slate-900">
          Pilih Paket Langganan
        </Heading>

        {plans.length === 0 ? (
          <EmptyState
            title="Belum ada paket aktif"
            description="Paket langganan untuk produk ini belum tersedia saat ini."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan, idx) => {
              const isSelected = activePlan && Number(activePlan.id) === Number(plan.id);
              return (
                <Card
                  key={plan?.id ?? `plan-${idx}`}
                  className={`border shadow-none ${
                    isSelected ? 'border-[#023E8A] ring-2 ring-[#023E8A]/15' : 'border-slate-200'
                  }`}
                >
                  <CardBody className="flex h-full flex-col justify-between gap-4 p-4 sm:p-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Heading as="h3" className="text-base font-semibold text-slate-900">
                          {plan.name || `${plan.duration_days || 30} Hari`}
                        </Heading>
                        <Badge>{plan.access_type || accessType}</Badge>
                      </div>
                      <Text className="text-lg font-bold tabular-nums text-[#023E8A]">
                        {formatRupiah(plan.price_per_slot)}
                        <Text as="span" className="text-xs font-normal text-slate-500">
                          {' '}
                          / slot ({plan.duration_days || 30} hari)
                        </Text>
                      </Text>
                      {plan.capacity ? (
                        <Text className="text-xs text-slate-500">
                          Kapasitas grup: {plan.capacity} peserta
                        </Text>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant={isSelected ? 'primary' : 'secondary'}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className="w-full"
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          Paket Dipilih
                        </>
                      ) : (
                        'Pilih Paket Ini'
                      )}
                    </Button>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Daftar Grup OPEN */}
      {activePlan ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading as="h2" className="text-lg font-bold text-slate-900">
              Grup Patungan Terbuka (OPEN)
            </Heading>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleAction('REQUEST', null)}
            >
              Ajukan Grup Baru
            </Button>
          </div>

          {/* Legenda Status Slot */}
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
              <Text as="span" className="text-xs font-medium text-slate-700">
                Keterangan Slot:
              </Text>
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Lunas (PAID)
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Di-hold (Locked)
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                  Tersedia
                </span>
              </div>
            </CardBody>
          </Card>

          {openGroups.length === 0 ? (
            <EmptyState
              title="Belum ada grup OPEN untuk paket ini"
              description="Kamu bisa mengajukan pembuatan grup baru untuk paket ini."
              action={
                <Button type="button" onClick={() => handleAction('REQUEST', null)}>
                  Ajukan Grup Baru
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {openGroups.map((group, idx) => {
                const capacity = Number(
                  group.capacity_snapshot ?? group.capacity ?? activePlan.capacity ?? 1
                );
                const paidCount = Number(group.paid_count ?? 0);
                const lockedCount = Number(group.locked_count ?? 0);
                const remainingSlots = Number(group.remaining_slots ?? 0);
                const occupiedCount =
                  paidCount + lockedCount > 0
                    ? paidCount + lockedCount
                    : Math.max(0, capacity - remainingSlots);
                const safeCap = capacity > 0 ? capacity : 1;
                const paidPct = Math.min(100, Math.max(0, (paidCount / safeCap) * 100));
                const lockedPct = Math.min(
                  100 - paidPct,
                  Math.max(0, (lockedCount / safeCap) * 100)
                );

                return (
                  <Card key={group?.id ?? `group-${idx}`} className="border border-slate-200 shadow-none">
                    <CardBody className="space-y-4 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 shrink-0 text-[#023E8A]" />
                          <Text as="span" className="text-sm font-bold text-slate-900">
                            {group.code || `Grup #${group?.id ?? idx + 1}`}
                          </Text>
                        </div>
                        <StatusBadge status={group.status} />
                      </div>

                      <div className="space-y-2">
                        <ProgressBar
                          value={occupiedCount}
                          max={capacity}
                          label={`Slot Terisi: ${occupiedCount}/${capacity} (Sisa ${remainingSlots} slot)`}
                          showRatio
                        />

                        {/* Bar Segmented PAID vs LOCKED */}
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${paidPct}%` }}
                            title={`Lunas (PAID): ${paidCount}`}
                          />
                          <div
                            className="h-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${lockedPct}%` }}
                            title={`Di-hold (Locked): ${lockedCount}`}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-medium text-emerald-700">
                              PAID: {paidCount} slot
                            </span>
                            <span className="font-medium text-amber-700">
                              Locked (Hold): {lockedCount} slot
                            </span>
                          </div>
                          <Text as="span" className="text-xs text-slate-600">
                            Sisa kuota:{' '}
                            <strong className="font-semibold text-slate-900">
                              {remainingSlots} slot
                            </strong>
                          </Text>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-slate-600">
                        {group.expires_at ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span>Berakhir:</span>
                            <Countdown
                              targetTime={group.expires_at}
                              onExpire={() => refetch()}
                            />
                          </span>
                        ) : null}
                      </div>

                      <Button
                        type="button"
                        disabled={remainingSlots <= 0}
                        onClick={() => handleAction('JOIN', group.id)}
                        className="w-full"
                      >
                        {remainingSlots > 0 ? 'Gabung Grup Ini' : 'Slot Penuh'}
                      </Button>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* Bagian FAQ Produk */}
      <section className="space-y-3">
        <div>
          <Heading as="h2" className="text-lg font-bold text-slate-900">
            Pertanyaan Umum (FAQ)
          </Heading>
          <Text className="text-xs text-slate-600">
            Informasi penting terkait aturan patungan, pembayaran, dan akses akun.
          </Text>
        </div>

        {faqs.length === 0 ? (
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="p-5 text-sm text-slate-600">
              Belum ada FAQ khusus untuk produk ini.
            </CardBody>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => {
              const faqId = faq.id ?? idx;
              const isOpen = openFaqIds.includes(faqId);
              return (
                <Card key={faqId} className="border border-slate-200 shadow-none">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(faqId)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 p-4 text-left"
                  >
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">
                      {faq.question}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="border-t border-slate-100 px-4 pb-4 pt-3 text-sm leading-relaxed text-slate-600">
                      {faq.answer}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </PageContainer>
  );
}