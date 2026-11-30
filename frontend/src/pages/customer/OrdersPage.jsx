import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ExternalLink, Receipt } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatusBadge,
  Tabs,
} from '@/components/ui';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

const ORDER_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'AWAITING_PAYMENT', label: 'Menunggu Bayar' },
  { key: 'PENDING_VERIFICATION', label: 'Verifikasi' },
  { key: 'REVISION_REQUIRED', label: 'Revisi' },
  { key: 'PAID', label: 'Lunas' },
  { key: 'ACTIVE', label: 'Aktif' },
  { key: 'EXPIRED', label: 'Kedaluwarsa' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
];

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function getRemainingDays(order) {
  if (typeof order?.remaining_days === 'number') {
    return order.remaining_days;
  }
  const endDateStr =
    order?.group?.expires_at ||
    order?.group?.ends_at ||
    order?.expires_at ||
    order?.ends_at;
  if (!endDateStr) return null;
  const diffMs = Date.parse(endDateStr) - Date.now();
  if (Number.isNaN(diffMs)) return null;
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

async function fetchOrders() {
  const response = await apiClient.get('/orders');
  const raw = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('ALL');

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['orders'],
    queryFn: fetchOrders,
  });

  const expiringActiveOrders = useMemo(() => {
    return orders
      .map((order) => {
        const groupStatus = order?.group?.status || order?.group_status;
        const isGroupActive = groupStatus === 'ACTIVE' || order?.status === 'ACTIVE';
        const daysLeft = getRemainingDays(order);
        return {
          order,
          daysLeft,
          isExpiringSoon: isGroupActive && daysLeft !== null && daysLeft <= 3,
        };
      })
      .filter((item) => item.isExpiringSoon);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    return orders.filter((order) => order.status === activeTab);
  }, [orders, activeTab]);

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <Skeleton className="h-12 w-64 rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError) {
    return (
      <PageContainer className="py-10">
        <EmptyState
          title="Gagal memuat daftar pesanan"
          description={
            error?.response?.data?.message ||
            error?.message ||
            'Terjadi kendala saat mengambil data pesanan.'
          }
          action={
            <Button type="button" onClick={() => navigate('/catalog')}>
              Jelajahi Katalog
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pesanan & Grup Saya</h1>
          <p className="text-sm text-slate-600">
            Pantau status pembayaran, revisi bukti transfer, dan masa aktif grup patunganmu.
          </p>
        </div>
        <Button type="button" onClick={() => navigate('/catalog')}>
          Cari Paket Baru
        </Button>
      </div>

      {/* Banner Alert Dinamis H-3 */}
      {expiringActiveOrders.map(({ order, daysLeft }) => (
        <Alert
          key={`exp-${order.id}`}
          variant="warning"
          title={`Masa aktif akan berakhir dalam ${daysLeft} hari`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Grup{' '}
              <span className="font-semibold">
                {order.group?.code || order.product?.name || `#${order.id}`}
              </span>{' '}
              akan segera berakhir. Pastikan kamu sudah menyiapkan perpanjangan bila dibutuhkan.
            </span>
            <Link
              to={`/dashboard/orders/${order.id}`}
              className="font-semibold underline hover:text-amber-950"
            >
              Lihat Detail Grup
            </Link>
          </div>
        </Alert>
      ))}

      <Tabs
        tabs={ORDER_TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {filteredOrders.length === 0 ? (
        <EmptyState
          title="Belum ada pesanan pada filter ini"
          description="Mulai patungan langganan favoritmu melalui halaman katalog."
          action={
            <Button type="button" onClick={() => navigate('/catalog')}>
              Buka Katalog
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const totalPrice = Number(
              order.total_amount ?? order.amount ?? order.price_per_slot ?? 0
            );
            const showPayAction = ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(
              order.status
            );

            return (
              <Card
                key={order.id}
                className="flex flex-col gap-4 border border-slate-200 p-5 shadow-none sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Receipt className="h-4 w-4 text-[#023E8A]" />
                      {order.order_number || `Order #${order.id}`}
                    </span>
                    <StatusBadge status={order.status} />
                  </div>

                  <p className="text-sm font-medium text-slate-800">
                    {order.product?.name || order.product_name || 'Paket Patungan'}{' '}
                    <span className="text-slate-500">
                      • {order.plan?.name || order.plan_name || ''}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span>
                      Grup:{' '}
                      <strong className="font-semibold text-slate-700">
                        {order.group?.code || order.group_code || '-'}
                      </strong>
                    </span>
                    <span>
                      Total:{' '}
                      <strong className="font-semibold tabular-nums text-slate-900">
                        {formatRupiah(totalPrice)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {showPayAction ? (
                    <Button
                      type="button"
                      onClick={() => navigate(`/payment/${order.id}`)}
                    >
                      {order.status === 'REVISION_REQUIRED'
                        ? 'Revisi Pembayaran'
                        : 'Bayar Sekarang'}
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate(`/dashboard/orders/${order.id}`)}
                  >
                    Detail Order
                    <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}