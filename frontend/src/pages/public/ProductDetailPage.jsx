import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronDown, ChevronUp, Clock, Layers, ShieldCheck, Sparkles, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Countdown,
  EmptyState,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useProductDetail, useRequestGroupMutation } from '@/features/catalog/hooks';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';
import { cn } from '@/lib/cn';

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const setPendingIntent = useGuestCheckoutStore((s) => s.setPendingIntent);

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useProductDetail(slug);

  const requestGroupMutation = useRequestGroupMutation();

  const plans = useMemo(() => {
    const list = Array.isArray(product?.plans) ? product.plans : [];
    return list.filter((plan) => plan.is_active !== false);
  }, [product]);

  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [openFaqIds, setOpenFaqIds] = useState([]);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [requestFeedback, setRequestFeedback] = useState('');
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    if (plans.length > 0) {
      const stillExists = plans.some((p) => p.id === selectedPlanId);
      if (!stillExists) {
        setSelectedPlanId(plans[0].id);
      }
    } else {
      setSelectedPlanId(null);
    }
  }, [plans, selectedPlanId]);

  const selectedPlan = useMemo(() => {
    if (!plans.length) return null;
    return plans.find((p) => p.id === selectedPlanId) || plans[0];
  }, [plans, selectedPlanId]);

  const openGroups = useMemo(() => {
    const groups = Array.isArray(selectedPlan?.groups) ? selectedPlan.groups : [];
    return groups.filter((group) => group.status === 'OPEN');
  }, [selectedPlan]);

  const joinableGroups = useMemo(() => {
    return openGroups.filter((group) => Number(group.remaining_slots ?? 0) > 0);
  }, [openGroups]);

  const shouldShowRequestGroupButton =
    Boolean(selectedPlan) && (openGroups.length === 0 || joinableGroups.length === 0);

  const accessType =
    selectedPlan?.access_type || product?.access_type || 'INVITE';

  const seoTitle = product
    ? product.meta_title ||
      `${product.name} - Patungan Mulai ${formatRupiah(selectedPlan?.price_per_slot || 0)}`
    : 'Detail Paket Patungan — Barengan.id';

  const seoDescription = product
    ? product.meta_description ||
      product.short_description ||
      'Detail paket patungan langganan digital di Barengan.id.'
    : 'Detail paket patungan langganan digital di Barengan.id.';

  const toggleFaq = (id) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openRequestModal = () => {
    if (!isAuthenticated) {
      const returnUrl = `/checkout?product=${encodeURIComponent(product.slug)}&plan=${selectedPlan.id}&mode=REQUEST`;
      setPendingIntent({
        intentMode: 'REQUEST',
        productSlug: product.slug,
        planId: selectedPlan.id,
        groupId: null,
        returnUrl,
      });
      toast.error('Silakan login terlebih dahulu untuk mengajukan grup baru.');
      navigate('/login');
      return;
    }

    setRequestFeedback('');
    setRequestError('');
    setIsRequestModalOpen(true);
  };

  const handleJoinGroup = (group) => {
    const checkoutUrl = `/checkout?product=${encodeURIComponent(product.slug)}&plan=${selectedPlan.id}&group=${group.id}&mode=JOIN`;

    if (!isAuthenticated) {
      setPendingIntent({
        intentMode: 'JOIN',
        productSlug: product.slug,
        planId: selectedPlan.id,
        groupId: group.id,
        returnUrl: checkoutUrl,
      });
      toast.error('Silakan login terlebih dahulu untuk mengamankan slot.');
      navigate('/login');
      return;
    }

    navigate(checkoutUrl, {
      state: {
        product,
        plan: selectedPlan,
        group,
      },
    });
  };

  const handleConfirmRequestGroup = async () => {
    if (!product || !selectedPlan) return;
    setRequestFeedback('');
    setRequestError('');

    if (accessType === 'INVITE' && !inviteEmail.trim()) {
      setRequestError('Masukkan email undangan (invite_email) untuk paket bertipe INVITE.');
      return;
    }

    try {
      const res = await requestGroupMutation.mutateAsync({
        planId: selectedPlan.id,
        paymentMethod: 'WALLET',
        termsAccepted: true,
        inviteEmail: accessType === 'INVITE' ? inviteEmail.trim() : undefined,
      });
      setRequestFeedback(
        res?.message || 'Request grup baru berhasil dikirim.'
      );
      setInviteEmail('');
      await refetch();
    } catch (err) {
      setRequestError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal mengirim request grup baru.'
      );
    }
  };

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  if (isError || !product) {
    const errorDescription =
      error?.response?.data?.message ||
      error?.message ||
      'Paket langganan yang kamu cari tidak tersedia atau terjadi gangguan saat memuat data.';

    return (
      <PageContainer className="py-10">
        <EmptyState
          title="Produk tidak ditemukan"
          description={errorDescription}
          action={
            <Button type="button" onClick={() => navigate('/catalog')}>
              Kembali ke Katalog
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const faqs = Array.isArray(product.faqs) ? product.faqs : [];

  return (
    <PageContainer className="space-y-8 py-6">
      <DynamicSeo
        title={seoTitle}
        description={seoDescription}
        image={product.thumbnail_url}
        slug={product.slug}
      />

      {/* Breadcrumb & Header Produk */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link to="/catalog" className="hover:text-[#023E8A] hover:underline">
            Katalog
          </Link>
          <span>/</span>
          <span>{product.category?.name || 'Langganan'}</span>
          <span>/</span>
          <span className="font-medium text-slate-800">{product.name}</span>
        </div>

        <Card className="border border-slate-200 p-6 shadow-none">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{accessType}</Badge>
                {product.category?.name ? (
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-medium text-slate-700">
                    {product.category.name}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Auto-refresh slot tiap 15 detik
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
                {product.name}
              </h1>

              {product.short_description ? (
                <p className="text-sm font-medium text-slate-700">
                  {product.short_description}
                </p>
              ) : null}

              {product.description ? (
                <p className="text-sm leading-relaxed text-slate-600">
                  {product.description}
                </p>
              ) : null}
            </div>

            {product.thumbnail_url ? (
              <img
                src={product.thumbnail_url}
                alt={product.name}
                className="h-28 w-28 shrink-0 rounded-xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#023E8A]">
                <Layers className="h-8 w-8" />
              </div>
            )}
          </div>

          {/* Panduan Penggunaan & Tipe Akses */}
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#023E8A]" />
                <span>Tipe Akses: {accessType}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {accessType === 'INVITE'
                  ? 'Akses diberikan melalui undangan resmi ke akun/email peserta setelah kuota grup terpenuhi dan paket diaktifkan.'
                  : 'Akses diberikan melalui kredensial bersama di Credential Vault dengan aturan penggunaan slot/profil yang jelas.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-[#023E8A]" />
                <span>Panduan Penggunaan (Usage Guide)</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {product.usage_guide ||
                  'Setelah pembayaran dikonfirmasi dan grup aktif, kredensial atau undangan tersedia di menu Credential Vault.'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Selector Plan + Daftar Grup OPEN */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Selector Plan */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">1. Pilih Durasi Paket</h2>
            <p className="text-xs text-slate-600">
              Pilih durasi, harga per slot, dan kapasitas grup yang diinginkan.
            </p>
          </div>

          {plans.length === 0 ? (
            <Card className="border border-slate-200 p-5 text-sm text-slate-600 shadow-none">
              Belum ada paket aktif untuk produk ini.
            </Card>
          ) : (
            <div className="space-y-3">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={cn(
                      'w-full rounded-xl border p-4 text-left transition-colors',
                      isSelected
                        ? 'border-[#023E8A] bg-blue-50/40 ring-2 ring-[#023E8A]/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {plan.name || `${plan.duration_days} Hari`}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Durasi {plan.duration_days} hari • Kapasitas {plan.capacity} slot •{' '}
                          {plan.access_type}
                        </p>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[#023E8A]">
                        {formatRupiah(plan.price_per_slot)}
                        <span className="text-xs font-normal text-slate-500">/slot</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Daftar Grup OPEN */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                2. Grup Terbuka (OPEN)
              </h2>
              <p className="text-xs text-slate-600">
                {selectedPlan
                  ? `Paket: ${selectedPlan.name || `${selectedPlan.duration_days} Hari`} (${formatRupiah(selectedPlan.price_per_slot)}/slot)`
                  : 'Pilih paket terlebih dahulu'}
              </p>
            </div>

            {shouldShowRequestGroupButton ? (
              <Button type="button" onClick={openRequestModal}>
                Request Grup Baru
              </Button>
            ) : null}
          </div>

          {/* Legenda Status Slot */}
          <Card className="border border-slate-200 p-3.5 shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-700">Keterangan Slot:</span>
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Lunas (PAID)
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Di-hold (locked)
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                  Tersedia
                </span>
              </div>
            </div>
          </Card>

          {openGroups.length === 0 ? (
            <Card className="border border-slate-200 p-6 text-center shadow-none">
              <Users className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                Belum ada grup OPEN untuk paket ini
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Ajukan pembuatan grup baru agar slot patungan dapat segera dibuka.
              </p>
              <div className="mt-4">
                <Button type="button" onClick={openRequestModal}>
                  Request Grup Baru
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {openGroups.map((group) => {
                const capacity = Number(group.capacity ?? selectedPlan?.capacity ?? 1);
                const paidCount = Number(group.paid_count ?? 0);
                const lockedCount = Number(group.locked_count ?? 0);
                const remainingSlots = Number(group.remaining_slots ?? 0);
                const occupiedCount = paidCount + lockedCount;
                const canJoin = remainingSlots > 0;

                const safeCap = capacity > 0 ? capacity : 1;
                const paidPct = Math.min(100, Math.max(0, (paidCount / safeCap) * 100));
                const lockedPct = Math.min(
                  100 - paidPct,
                  Math.max(0, (lockedCount / safeCap) * 100)
                );

                return (
                  <Card
                    key={group.id}
                    className="space-y-4 border border-slate-200 p-5 shadow-none"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-bold text-slate-900">
                          {group.code}
                        </span>
                        <StatusBadge status={group.status} />
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">Batas waktu:</span>
                        {group.expires_at ? (
                          <Countdown
                            targetTime={group.expires_at}
                            onExpire={() => refetch()}
                          />
                        ) : (
                          <span className="text-xs font-medium text-slate-600">-</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <ProgressBar
                        value={occupiedCount}
                        max={capacity}
                        label={`Sisa slot: ${remainingSlots} dari ${capacity}`}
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
                          title={`Di-hold (locked): ${lockedCount}`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-emerald-700">
                            PAID: {paidCount} slot
                          </span>
                          <span className="font-medium text-amber-700">
                            Locked (Hold): {lockedCount} slot
                          </span>
                        </div>
                        <span className="font-semibold text-slate-900">
                          Sisa Slot: {remainingSlots}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
                      {canJoin ? (
                        <Button type="button" onClick={() => handleJoinGroup(group)}>
                          Gabung Grup
                        </Button>
                      ) : (
                        <Button type="button" disabled>
                          Grup Penuh
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}

              {joinableGroups.length === 0 ? (
                <Card className="border border-amber-200 bg-amber-50/50 p-4 shadow-none">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-amber-900">
                      Semua grup OPEN saat ini sudah penuh. Kamu bisa mengajukan grup baru.
                    </p>
                    <Button type="button" onClick={openRequestModal}>
                      Request Grup Baru
                    </Button>
                  </div>
                </Card>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Bagian FAQ Produk */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Pertanyaan Umum (FAQ)</h2>
          <p className="text-xs text-slate-600">
            Informasi penting terkait aturan patungan, pembayaran, dan akses akun.
          </p>
        </div>

        {faqs.length === 0 ? (
          <Card className="border border-slate-200 p-5 text-sm text-slate-600 shadow-none">
            Belum ada FAQ khusus untuk produk ini.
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
                    onClick={() => toggleFaq(faqId)}
                    className="flex w-full items-center justify-between gap-4 p-4 text-left"
                  >
                    <span className="text-sm font-semibold text-slate-900">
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

      {/* Modal Request Grup Baru */}
      <Modal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        title="Request Grup Baru"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Ajukan pembukaan grup baru untuk produk{' '}
            <span className="font-semibold text-slate-900">{product.name}</span> pada paket{' '}
            <span className="font-semibold text-slate-900">
              {selectedPlan?.name || `${selectedPlan?.duration_days} Hari`}
            </span>
            .
          </p>

          {accessType === 'INVITE' ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Email Undangan (Invite Email)
              </label>
              <Input
                type="email"
                placeholder="nama@email.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
          ) : null}

          {requestError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {requestError}
            </div>
          ) : null}

          {requestFeedback ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-[#023E8A]">
              {requestFeedback}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsRequestModalOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              disabled={requestGroupMutation.isPending}
              onClick={handleConfirmRequestGroup}
            >
              {requestGroupMutation.isPending ? 'Mengirim...' : 'Kirim Request Grup'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}