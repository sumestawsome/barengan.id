import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Users } from 'lucide-react';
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
          description={
            error?.response?.data?.message ||
            error?.message ||
            'Detail paket patungan tidak dapat dimuat.'
          }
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

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo
        title={product.meta_title || `${product.name} — Barengan.id`}
        description={
          product.meta_description ||
          product.short_description ||
          `Gabung grup patungan ${product.name} dengan harga hemat.`
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() => navigate('/catalog')}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Kembali ke Katalog
        </Button>
        <Badge>{accessType}</Badge>
      </div>

      <Card className="border border-slate-200 shadow-none">
        <CardBody className="space-y-3 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading level={1} className="text-2xl font-bold text-slate-900">
              {product.name}
            </Heading>
            {product.category?.name || product.category_name ? (
              <Text as="span" className="text-xs font-medium text-slate-500">
                {product.category?.name || product.category_name}
              </Text>
            ) : null}
          </div>

          {product.short_description ? (
            <Text className="text-sm text-slate-700">{product.short_description}</Text>
          ) : null}

          {product.description ? (
            <Text className="text-sm leading-relaxed text-slate-600">
              {product.description}
            </Text>
          ) : null}

          {product.usage_guide ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <Heading level={2} className="text-sm font-semibold text-slate-900">
                Panduan Penggunaan
              </Heading>
              <Text className="mt-1 whitespace-pre-line text-xs text-slate-600">
                {product.usage_guide}
              </Text>
            </div>
          ) : null}
        </CardBody>
      </Card>

      {/* Pilihan Paket */}
      <div className="space-y-3">
        <Heading level={2} className="text-lg font-bold text-slate-900">
          Pilih Paket Langganan
        </Heading>

        {plans.length === 0 ? (
          <EmptyState
            title="Belum ada paket aktif"
            description="Paket langganan untuk produk ini belum tersedia saat ini."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isSelected = activePlan && Number(activePlan.id) === Number(plan.id);
              return (
                <Card
                  key={plan.id}
                  className={`border shadow-none ${
                    isSelected ? 'border-[#023E8A] ring-2 ring-[#023E8A]/15' : 'border-slate-200'
                  }`}
                >
                  <CardBody className="flex h-full flex-col justify-between gap-4 p-5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Heading level={3} className="text-base font-semibold text-slate-900">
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
            <Heading level={2} className="text-lg font-bold text-slate-900">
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
              {openGroups.map((group) => {
                const capacity = Number(
                  group.capacity_snapshot ?? group.capacity ?? activePlan.capacity ?? 1
                );
                const remainingSlots = Number(group.remaining_slots ?? 0);
                const usedSlots = Math.max(0, capacity - remainingSlots);

                return (
                  <Card key={group.id} className="border border-slate-200 shadow-none">
                    <CardBody className="space-y-4 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-[#023E8A]" />
                          <Text as="span" className="text-sm font-bold text-slate-900">
                            {group.code || `Grup #${group.id}`}
                          </Text>
                        </div>
                        <StatusBadge status={group.status} />
                      </div>

                      <ProgressBar
                        value={usedSlots}
                        max={capacity}
                        label={`Slot Terisi: ${usedSlots}/${capacity} (Sisa ${remainingSlots} slot)`}
                        showRatio
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <Text as="span" className="text-xs text-slate-600">
                          Sisa kuota:{' '}
                          <strong className="font-semibold text-slate-900">
                            {remainingSlots} slot
                          </strong>
                        </Text>
                        {group.expires_at ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-slate-500" />
                            Berakhir:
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
    </PageContainer>
  );
}