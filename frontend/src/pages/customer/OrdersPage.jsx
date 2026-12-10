import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Receipt } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  EmptyState,
  Heading,
  Pagination,
  Skeleton,
  StatusBadge,
  Tabs,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';
import { useCountdown } from '@/context/CountdownContext';

const ORDER_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'AWAITING_PAYMENT', label: 'Menunggu Bayar' },
  { key: 'PENDING_VERIFICATION', label: 'Verifikasi' },
  { key: 'REVISION_REQUIRED', label: 'Revisi' },
  { key: 'PAID', label: 'Lunas' },
  { key: 'ACTIVE', label: 'Aktif' },
  { key: 'COMPLETED', label: 'Selesai' },
  { key: 'REFUNDED', label: 'Refund' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
];

const ITEMS_PER_PAGE = 10;

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function getSyncedNowMs(countdownCtx) {
  if (typeof countdownCtx?.getSyncedNow === 'function') {
    const synced = countdownCtx.getSyncedNow();
    if (synced instanceof Date) return synced.getTime();
    if (typeof synced === 'number') return synced;
    if (typeof synced === 'string') {
      const parsed = Date.parse(synced);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return Date.now();
}

function getRemainingDays(order, nowMs) {
  const isActive =
    order?.status === 'ACTIVE' ||
    order?.group?.status === 'ACTIVE' ||
    order?.group_status === 'ACTIVE';

  const endDateStr = isActive
    ? order?.group?.ends_at || order?.ends_at || order?.group?.expires_at || order?.expires_at
    : order?.group?.expires_at || order?.expires_at || order?.group?.ends_at || order?.ends_at;

  if (!endDateStr) return null;
  const targetMs = Date.parse(endDateStr);
  if (Number.isNaN(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - nowMs) / (1000 * 60 * 60 * 24)));
}

async function fetchOrders() {
  const response = await apiClient.get('/orders');
  const raw = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const countdownCtx = useCountdown();
  const [activeTab, setActiveTab] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['orders'],
    queryFn: fetchOrders,
  });

  const nowMs = getSyncedNowMs(countdownCtx);

  const expiringActiveOrders = useMemo(() => {
    return orders
      .map((order) => {
        const groupStatus = order?.group?.status || order?.group_status;
        const isGroupActive = groupStatus === 'ACTIVE' || order?.status === 'ACTIVE';
        const daysLeft = getRemainingDays(order, nowMs);
        return {
          order,
          daysLeft,
          isExpiringSoon: isGroupActive && daysLeft !== null && daysLeft <= 3,
        };
      })
      .filter((item) => item.isExpiringSoon);
  }, [orders, nowMs]);

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    return orders.filter((order) => order.status === activeTab);
  }, [orders, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedOrders = useMemo(() => {
    const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredOrders.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredOrders, safePage]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setCurrentPage(1);
  };

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <DynamicSeo title="Pesanan & Grup Saya — Barengan.id" noindex />
        <Skeleton className="h-12 w-64 rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Pesanan & Grup Saya — Barengan.id" noindex />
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
      <DynamicSeo title="Pesanan & Grup Saya — Barengan.id" noindex />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Heading level={1} className="text-2xl font-bold text-slate-900">
            Pesanan & Grup Saya
          </Heading>
          <Text className="text-sm text-slate-600">
            Pantau status pembayaran, revisi bukti transfer, dan masa aktif grup patunganmu.
          </Text>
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
            <Text as="span" className="text-xs">
              Grup{' '}
              <span className="font-semibold">
                {order.group?.code ||
                  order.group?.plan?.product?.name ||
                  order.product?.name ||
                  `#${order.id}`}
              </span>{' '}
              akan segera berakhir. Pastikan kamu sudah menyiapkan perpanjangan bila dibutuhkan.
            </Text>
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
        onChange={handleTabChange}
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
          {paginatedOrders.map((order) => {
            const totalPrice = Number(
              order.price_snapshot ??
                order.group?.price_snapshot ??
                order.total_amount ??
                order.amount ??
                order.price_per_slot ??
                0
            );
            const orderCode =
              order.order_code || order.order_number || `Order #${order.id}`;
            const productName =
              order.group?.plan?.product?.name ||
              order.plan?.product?.name ||
              order.product?.name ||
              order.product_name ||
              'Paket Patungan';
            const planName =
              order.group?.plan?.name || order.plan?.name || order.plan_name || '';
            const groupCode = order.group?.code || order.group_code || '-';
            const capacitySnapshot = order.group?.capacity_snapshot;
            const showPayAction = ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(
              order.status
            );

            return (
              <Card
                key={order.id}
                className="border border-slate-200 shadow-none"
              >
                <CardBody className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <Receipt className="h-4 w-4 text-[#023E8A]" />
                        {orderCode}
                      </span>
                      <StatusBadge status={order.status} type="order" />
                    </div>

                    <Text className="text-sm font-medium text-slate-800">
                      {productName}{' '}
                      {planName ? (
                        <Text as="span" className="text-slate-500">
                          - {planName}
                        </Text>
                      ) : null}
                    </Text>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <Text as="span" className="text-xs text-slate-500">
                        Grup:{' '}
                        <strong className="font-semibold text-slate-700">
                          {groupCode}
                        </strong>
                      </Text>
                      {capacitySnapshot ? (
                        <Text as="span" className="text-xs text-slate-500">
                          Kapasitas:{' '}
                          <strong className="font-semibold text-slate-700">
                            {capacitySnapshot} Slot
                          </strong>
                        </Text>
                      ) : null}
                      <Text as="span" className="text-xs text-slate-500">
                        Total:{' '}
                        <strong className="font-semibold tabular-nums text-slate-900">
                          {formatRupiah(totalPrice)}
                        </strong>
                      </Text>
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
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      ) : null}
    </PageContainer>
  );
}