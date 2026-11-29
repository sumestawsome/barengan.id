import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, ShieldAlert, Wallet } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Countdown,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import PageContainer from '@/components/layout/PageContainer';
import { useProductDetail } from '@/features/catalog/hooks';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';
import apiClient from '@/lib/apiClient';
import { cn } from '@/lib/cn';

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response?.data?.data ?? response?.data ?? null;
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const intentMode = useGuestCheckoutStore((s) => s.intentMode);
  const storedSlug = useGuestCheckoutStore((s) => s.productSlug);
  const storedPlanId = useGuestCheckoutStore((s) => s.planId);
  const storedGroupId = useGuestCheckoutStore((s) => s.groupId);
  const clearPendingIntent = useGuestCheckoutStore((s) => s.clearPendingIntent);

  const productSlug = searchParams.get('product') || storedSlug || '';
  const queryPlanId = searchParams.get('plan');
  const queryGroupId = searchParams.get('group');
  const queryMode = searchParams.get('mode');

  const activeMode = queryMode || intentMode || 'JOIN';
  const targetPlanId = queryPlanId ? Number(queryPlanId) : storedPlanId;
  const targetGroupId = queryGroupId ? Number(queryGroupId) : storedGroupId;

  const {
    data: product,
    isLoading: isProductLoading,
    isError: isProductError,
    error: productError,
    refetch: refetchProduct,
  } = useProductDetail(productSlug);

  const {
    data: currentUser,
    isLoading: isUserLoading,
    isError: isUserError,
  } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchCurrentUser,
    retry: false,
  });

  const plans = useMemo(() => {
    const list = Array.isArray(product?.plans) ? product.plans : [];
    return list.filter((plan) => plan.is_active !== false);
  }, [product]);

  const selectedPlan = useMemo(() => {
    if (!plans.length) return null;
    if (targetPlanId) {
      return plans.find((p) => Number(p.id) === Number(targetPlanId)) || plans[0];
    }
    return plans[0];
  }, [plans, targetPlanId]);

  const selectedGroup = useMemo(() => {
    const groups = Array.isArray(selectedPlan?.groups) ? selectedPlan.groups : [];
    if (!groups.length) return null;
    if (targetGroupId) {
      return groups.find((g) => Number(g.id) === Number(targetGroupId)) || null;
    }
    return groups.find((g) => g.status === 'OPEN' && Number(g.remaining_slots ?? 0) > 0) || null;
  }, [selectedPlan, targetGroupId]);

  const accessType = selectedPlan?.access_type || product?.access_type || 'INVITE';
  const livePrice = Number(selectedPlan?.price_per_slot ?? 0);
  const walletBalance = Number(
    currentUser?.wallet_balance ?? currentUser?.balance ?? currentUser?.wallet?.balance ?? 0
  );
  const isWalletEnough = walletBalance >= livePrice;

  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [inviteEmail, setInviteEmail] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [formError, setFormError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    if (!isWalletEnough && paymentMethod === 'WALLET') {
      setPaymentMethod('BANK_TRANSFER');
    }
  }, [isWalletEnough, paymentMethod]);

  const checkoutMutation = useMutation({
    mutationFn: async (payload) => {
      const endpoint =
        activeMode === 'REQUEST' ? '/orders/request-group' : '/orders/checkout';
      const response = await apiClient.post(endpoint, payload);
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async (data) => {
      clearPendingIntent();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product', productSlug] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ]);

      const orderId =
        data?.order?.id ?? data?.order_id ?? data?.id ?? data?.data?.id;

      if (paymentMethod === 'BANK_TRANSFER') {
        navigate(orderId ? `/payment/${orderId}` : '/orders');
      } else {
        navigate(orderId ? `/dashboard/orders/${orderId}` : '/dashboard/orders');
      }
    },
    onError: (err) => {
      const status = err?.response?.status;
      if (status === 409) {
        const msg =
          err?.response?.data?.message ||
          'Slot pada grup ini baru saja penuh. Silakan pilih grup lain atau ajukan grup baru.';
        setFormError(msg);
        setToastMessage(msg);
        refetchProduct();
        return;
      }

      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal memproses checkout. Silakan coba lagi.';
      setFormError(msg);
      setToastMessage(msg);
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setToastMessage('');

    if (!selectedPlan) {
      setFormError('Paket langganan tidak ditemukan.');
      return;
    }

    if (activeMode === 'JOIN') {
      if (!selectedGroup) {
        setFormError('Grup tidak ditemukan atau sudah tidak tersedia.');
        return;
      }
      if (Number(selectedGroup.remaining_slots ?? 0) <= 0) {
        setFormError('Slot grup sudah penuh. Silakan pilih grup lain atau request grup baru.');
        return;
      }
    }

    if (accessType === 'INVITE' && !isValidEmail(inviteEmail)) {
      setFormError('Masukkan format email undangan (invite_email) yang valid untuk akses INVITE.');
      return;
    }

    if (paymentMethod === 'WALLET' && !isWalletEnough) {
      setFormError('Saldo dompet tidak mencukupi untuk harga paket ini.');
      return;
    }

    if (!termsAccepted) {
      setFormError(
        'Centang persetujuan bahwa refund hanya masuk ke saldo dompet (tanpa withdraw) terlebih dahulu.'
      );
      return;
    }

    const payload = {
      product_slug: product.slug,
      plan_id: selectedPlan.id,
      payment_method: paymentMethod,
      terms_accepted: true,
    };

    if (activeMode === 'JOIN' && selectedGroup) {
      payload.group_id = selectedGroup.id;
    }

    if (accessType === 'INVITE') {
      payload.invite_email = inviteEmail.trim();
    }

    await checkoutMutation.mutateAsync(payload);
  };

  if (isProductLoading || isUserLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-xl lg:col-span-7" />
          <Skeleton className="h-80 rounded-xl lg:col-span-5" />
        </div>
      </PageContainer>
    );
  }

  if (!productSlug || isProductError || !product || !selectedPlan) {
    return (
      <PageContainer className="py-10">
        <EmptyState
          title="Data checkout tidak tersedia"
          description={
            productError?.response?.data?.message ||
            productError?.message ||
            'Pilih produk dan paket terlebih dahulu dari katalog sebelum melanjutkan checkout.'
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

  return (
    <PageContainer className="space-y-6 py-6">
      {toastMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{toastMessage}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {activeMode === 'REQUEST' ? 'Checkout Request Grup Baru' : 'Checkout & Reservasi Slot'}
          </h1>
          <p className="text-sm text-slate-600">
            Konfirmasi detail paket, email undangan, dan metode pembayaran sebelum slot dikunci.
          </p>
        </div>
        <Badge>{accessType}</Badge>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Form Detail & Pembayaran */}
        <div className="space-y-6 lg:col-span-7">
          {accessType === 'INVITE' ? (
            <Card className="space-y-3 border border-slate-200 p-5 shadow-none">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Email Undangan (Invite Email)
                </h2>
                <p className="text-xs text-slate-600">
                  Wajib diisi karena paket ini menggunakan metode akses INVITE.
                </p>
              </div>
              <Input
                type="email"
                required
                placeholder="contoh@email.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </Card>
          ) : null}

          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Metode Pembayaran</h2>
              <p className="text-xs text-slate-600">
                Pilih salah satu metode pembayaran (tidak mendukung split payment).
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('BANK_TRANSFER')}
                className={cn(
                  'rounded-xl border p-4 text-left transition-colors',
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'border-[#023E8A] bg-blue-50/40 ring-2 ring-[#023E8A]/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    Transfer Bank Manual
                  </span>
                  {paymentMethod === 'BANK_TRANSFER' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#023E8A]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Lanjut ke instruksi transfer pada halaman pembayaran pesanan.
                </p>
              </button>

              <button
                type="button"
                disabled={!isWalletEnough}
                onClick={() => isWalletEnough && setPaymentMethod('WALLET')}
                className={cn(
                  'rounded-xl border p-4 text-left transition-colors',
                  !isWalletEnough
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                    : paymentMethod === 'WALLET'
                    ? 'border-[#023E8A] bg-blue-50/40 ring-2 ring-[#023E8A]/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Wallet className="h-4 w-4 text-[#023E8A]" />
                    Saldo Dompet
                  </span>
                  {paymentMethod === 'WALLET' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#023E8A]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Saldo saat ini:{' '}
                  <span className="font-semibold tabular-nums text-slate-900">
                    {isUserError ? 'Tidak tersedia' : formatRupiah(walletBalance)}
                  </span>
                </p>
                {!isWalletEnough ? (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    Saldo kurang dari harga paket ({formatRupiah(livePrice)})
                  </p>
                ) : null}
              </button>
            </div>
          </Card>

          <Card className="space-y-3 border border-slate-200 p-5 shadow-none">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#023E8A]" />
              <div className="text-xs leading-relaxed text-slate-600">
                Pastikan data sudah sesuai. Jika terjadi pembatalan atau refund sesuai ketentuan,
                dana refund hanya dikreditkan ke saldo dompet di Barengan.id.
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 pt-1">
              <Checkbox
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
              />
              <span className="text-xs font-medium text-slate-800">
                Saya menyetujui kebijakan bahwa refund hanya masuk ke saldo dompet (tanpa withdraw)
              </span>
            </label>
          </Card>

          {formError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
              {formError}
            </div>
          ) : null}
        </div>

        {/* Kolom Kanan: Ringkasan Harga Terbaru dari Server */}
        <div className="lg:col-span-5">
          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <h2 className="text-base font-semibold text-slate-900">Ringkasan Pesanan</h2>

            <div className="space-y-2 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Produk</span>
                <span className="font-semibold text-slate-900">{product.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Paket</span>
                <span className="font-medium text-slate-800">
                  {selectedPlan.name || `${selectedPlan.duration_days} Hari`}
                </span>
              </div>
              {activeMode === 'JOIN' && selectedGroup ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Grup</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{selectedGroup.code}</span>
                      <StatusBadge status={selectedGroup.status} />
                    </div>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Sisa Slot</span>
                    <span className="font-semibold tabular-nums text-slate-900">
                      {selectedGroup.remaining_slots} slot
                    </span>
                  </div>
                  {selectedGroup.expires_at ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Batas Waktu Grup</span>
                      <Countdown targetTime={selectedGroup.expires_at} onExpire={() => refetchProduct()} />
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Mode</span>
                  <span className="font-medium text-slate-800">Request Grup Baru</span>
                </div>
              )}
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <span className="text-sm font-semibold text-slate-700">Total Tagihan (Server)</span>
              <span className="text-xl font-bold tabular-nums text-[#023E8A]">
                {formatRupiah(livePrice)}
              </span>
            </div>

            <Button
              type="submit"
              disabled={checkoutMutation.isPending}
              className="w-full"
            >
              {checkoutMutation.isPending ? 'Memproses...' : 'Konfirmasi & Lanjutkan'}
            </Button>
          </Card>
        </div>
      </form>
    </PageContainer>
  );
}