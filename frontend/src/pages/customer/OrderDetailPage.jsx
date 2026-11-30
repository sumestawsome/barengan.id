import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock, Users } from 'lucide-react';
import {
  Button,
  Card,
  Countdown,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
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
    refetchInterval: 15000,
  });

  const groupInfo = useMemo(() => {
    const group = order?.group || {};
    const capacity = Number(
      group.capacity ?? order?.plan?.capacity ?? order?.capacity ?? 1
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

    return {
      code: group.code || order?.group_code || '-',
      status: group.status || order?.group_status || 'OPEN',
      capacity,
      paidCount,
      expiresAt: group.expires_at || order?.expires_at || null,
      members,
    };
  }, [order]);

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError || !order) {
    return (
      <PageContainer className="py-10">
        <EmptyState
          title="Detail pesanan tidak ditemukan"
          description={
            error?.response?.data?.message ||
            error?.message ||
            'Data pesanan tidak tersedia.'
          }
          action={
            <Button type="button" onClick={() => navigate('/orders')}>
              Kembali ke Daftar Pesanan
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const totalAmount = Number(
    order.total_amount ?? order.amount ?? order.price_per_slot ?? 0
  );
  const showPayAction = ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(
    order.status
  );

  return (
    <PageContainer className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/orders')}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Daftar Pesanan
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Detail Pesanan #{order.order_number || order.id}
            </h1>
            <p className="text-sm text-slate-600">
              {order.product?.name || order.product_name || 'Paket Patungan'} •{' '}
              {order.plan?.name || order.plan_name || ''}
            </p>
          </div>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Timeline Progres Grup & Anggota Anonim */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#023E8A]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Timeline Progres Grup ({groupInfo.code})
                </h2>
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
              <span>
                Status Grup:{' '}
                <strong className="font-semibold text-slate-900">{groupInfo.status}</strong>
              </span>
              {groupInfo.expiresAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  Batas waktu:
                  <Countdown targetTime={groupInfo.expiresAt} onExpire={() => refetch()} />
                </span>
              ) : null}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Anggota Terkonfirmasi (Anonim)
              </p>

              {groupInfo.members.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {groupInfo.paidCount} slot sudah terkonfirmasi lunas.
                </p>
              ) : (
                <ul className="space-y-2">
                  {groupInfo.members.map((member, idx) => (
                    <li
                      key={member.id ?? idx}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {anonymizeMemberName(member, idx)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Terkonfirmasi
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Kolom Kanan: Informasi Pesanan */}
        <div className="lg:col-span-5">
          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <h2 className="text-base font-semibold text-slate-900">Informasi Pesanan</h2>

            <div className="space-y-2.5 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Status Order</span>
                <StatusBadge status={order.status} />
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Metode Bayar</span>
                <span className="font-medium text-slate-800">
                  {order.payment_method || '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Total Tagihan</span>
                <span className="font-bold tabular-nums text-[#023E8A]">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>

            {showPayAction ? (
              <Button
                type="button"
                onClick={() => navigate(`/payment/${order.id}`)}
                className="w-full"
              >
                {order.status === 'REVISION_REQUIRED'
                  ? 'Revisi Pembayaran Sekarang'
                  : 'Lanjutkan Pembayaran'}
              </Button>
            ) : null}
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}