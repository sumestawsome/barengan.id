import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  MessageSquareWarning,
  Users,
} from 'lucide-react';
import {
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
import apiClient from '@/lib/apiClient';

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function resolveOrderErrorMessage(err) {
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
      'Terjadi konflik data atau status pesanan. Muat ulang halaman lalu coba kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk melihat detail pesanan ini.'
    );
  }

  return data?.message || err?.message || 'Data pesanan tidak tersedia.';
}

function anonymizeMemberName(member, index) {
  const rawName =
    member?.masked_name ||
    member?.alias ||
    member?.display_name ||
    member?.name ||
    member?.user?.name ||
    '';

  if (!rawName) {
    return `Anggota #${index + 1}`;
  }

  if (rawName.includes('*')) {
    return rawName;
  }

  return rawName
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return `${part}*`;
      return `${part[0]}${'*'.repeat(Math.min(3, part.length - 1))}`;
    })
    .join(' ');
}

async function fetchOrderDetail(orderId) {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response?.data?.data ?? response?.data ?? null;
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['order', id],
    queryFn: () => fetchOrderDetail(id),
    enabled: Boolean(id),
    retry: (failureCount, err) => {
      const status = err?.response?.status;
      if ([401, 403, 404, 422, 429].includes(status)) return false;
      return failureCount < 1;
    },
    refetchInterval: (query) => (query.state.status === 'error' ? false : 15000),
  });

  const groupInfo = useMemo(() => {
    const group = order?.group || {};
    const plan = group.plan || order?.plan || {};
    const product = plan.product || order?.product || {};

    const capacity = Number(
      group.capacity_snapshot ??
        group.capacity ??
        plan.capacity ??
        order?.capacity ??
        1
    );
    const paidCount = Number(
      group.paid_count ?? group.confirmed_count ?? order?.paid_count ?? 0
    );
    const members = Array.isArray(group.members)
      ? group.members
      : Array.isArray(order?.group_members)
      ? order.group_members
      : Array.isArray(order?.members)
      ? order.members
      : [];

    const groupStatus = group.status || order?.group_status || 'OPEN';
    const isGroupActive = groupStatus === 'ACTIVE';
    const targetTime = isGroupActive
      ? group.ends_at || order?.ends_at || group.expires_at || order?.expires_at || null
      : group.expires_at || order?.expires_at || group.ends_at || order?.ends_at || null;

    return {
      code: group.code || order?.group_code || '-',
      status: groupStatus,
      productName: product.name || order?.product_name || 'Paket Patungan',
      planName: plan.name || order?.plan_name || '',
      capacity,
      paidCount,
      targetTime,
      members,
    };
  }, [order]);

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <DynamicSeo title="Detail Pesanan — Barengan.id" noindex />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError || !order) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Detail Pesanan Tidak Ditemukan — Barengan.id" noindex />
        <EmptyState
          title="Detail pesanan tidak ditemukan"
          description={resolveOrderErrorMessage(error)}
          action={
            <Button type="button" onClick={() => navigate('/orders')}>
              Kembali ke Daftar Pesanan
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const orderCode = order.order_code || order.order_number || `#${order.id}`;
  const totalAmount = Number(
    order.price_snapshot ??
      order.group?.price_snapshot ??
      order.total_amount ??
      order.amount ??
      order.price_per_slot ??
      0
  );
  const orderStatus = String(order.status || '').toUpperCase();
  const isPaidOrFulfilledOrder = ['PAID', 'ACTIVE', 'COMPLETED'].includes(orderStatus);
  const showPayAction = ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(orderStatus);
  const canAccessVault =
    ['ACTIVE', 'COMPLETED'].includes(orderStatus) ||
    (isPaidOrFulfilledOrder &&
      ['ACTIVE', 'WAITING_CREDENTIALS'].includes(String(groupInfo.status || '').toUpperCase()));
  const canSubmitComplaint = ['ACTIVE', 'COMPLETED'].includes(orderStatus);

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo title={`Detail Pesanan ${orderCode} — Barengan.id`} noindex />

      <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/orders')}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Daftar Pesanan
          </Button>
          <div className="min-w-0 flex-1">
            <Heading as="h1" className="break-words text-xl font-bold text-slate-900 sm:text-2xl">
              Detail Pesanan {orderCode}
            </Heading>
            <Text className="break-words text-sm text-slate-600">
              {groupInfo.productName}
              {groupInfo.planName ? ` • ${groupInfo.planName}` : ''}
            </Text>
          </div>
        </div>
        <StatusBadge status={order.status} type="order" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Timeline Progres Grup & Anggota Anonim */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#023E8A]" />
                  <Heading as="h2" className="text-base font-semibold text-slate-900">
                    Timeline Progres Grup ({groupInfo.code})
                  </Heading>
                </div>
                <StatusBadge status={groupInfo.status} />
              </div>

              <ProgressBar
                value={groupInfo.paidCount}
                max={groupInfo.capacity}
                label={`Slot Terkonfirmasi (PAID): ${groupInfo.paidCount}/${groupInfo.capacity}`}
                showRatio
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <Text as="span" className="text-xs text-slate-600">
                  Status Grup:{' '}
                  <strong className="font-semibold text-slate-900">
                    {groupInfo.status}
                  </strong>
                </Text>
                {groupInfo.targetTime ? (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>Batas waktu:</span>
                    <Countdown
                      targetTime={groupInfo.targetTime}
                      onExpire={() => refetch()}
                    />
                  </span>
                ) : null}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <Text className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Anggota Terkonfirmasi (Anonim)
                </Text>

                {groupInfo.members.length === 0 ? (
                  <Text className="text-xs text-slate-500">
                    {groupInfo.paidCount} slot sudah terkonfirmasi lunas.
                  </Text>
                ) : (
                  <ul className="space-y-2">
                    {groupInfo.members.map((member, idx) => (
                      <li
                        key={member?.id ?? `member-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs"
                      >
                        <span className="min-w-0 truncate font-medium text-slate-800">
                          {anonymizeMemberName(member, idx)}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terkonfirmasi
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Kolom Kanan: Informasi Pesanan & Akses Cepat */}
        <div className="lg:col-span-5">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <Heading as="h2" className="text-base font-semibold text-slate-900">
                Informasi Pesanan
              </Heading>

              <div className="space-y-2.5 border-b border-slate-100 pb-4 text-sm">
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Kode Pesanan
                  </Text>
                  <Text as="span" className="font-semibold text-slate-900">
                    {orderCode}
                  </Text>
                </div>
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Status Order
                  </Text>
                  <StatusBadge status={order.status} type="order" />
                </div>
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Metode Bayar
                  </Text>
                  <Text as="span" className="font-medium text-slate-800">
                    {order.payment_method || '-'}
                  </Text>
                </div>
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Total Tagihan
                  </Text>
                  <Text as="span" className="font-bold tabular-nums text-[#023E8A]">
                    {formatRupiah(totalAmount)}
                  </Text>
                </div>
              </div>

              <div className="space-y-2.5">
                {showPayAction ? (
                  <Button
                    type="button"
                    onClick={() => navigate(`/payment/${order.id}`)}
                    className="w-full"
                  >
                    {orderStatus === 'REVISION_REQUIRED'
                      ? 'Revisi Pembayaran Sekarang'
                      : 'Lanjutkan Pembayaran'}
                  </Button>
                ) : null}

                {canAccessVault ? (
                  <Button
                    type="button"
                    variant={showPayAction ? 'secondary' : 'primary'}
                    onClick={() => navigate(`/dashboard/vault/${order.id}`)}
                    className="w-full"
                  >
                    <KeyRound className="mr-1.5 h-4 w-4" />
                    Buka Credential Vault
                  </Button>
                ) : null}

                {canSubmitComplaint ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      navigate(`/dashboard/complaints?orderId=${encodeURIComponent(order.id)}`)
                    }
                    className="w-full"
                  >
                    <MessageSquareWarning className="mr-1.5 h-4 w-4" />
                    Ajukan Komplain Pesanan
                  </Button>
                ) : null}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}