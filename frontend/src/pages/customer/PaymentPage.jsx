import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  CopyField,
  Countdown,
  EmptyState,
  FileUpload,
  FormField,
  Heading,
  Input,
  Skeleton,
  StatusBadge,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import apiClient from '@/lib/apiClient';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function resolvePaymentErrorMessage(err, fallbackMessage) {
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
      'Terjadi konflik status pembayaran atau batas waktu pesanan. Muat ulang halaman lalu coba kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk mengakses atau memproses pembayaran pesanan ini.'
    );
  }

  return data?.message || err?.message || fallbackMessage;
}

function getLatestRejectedReason(order) {
  const proofs = Array.isArray(order?.payment_proofs) ? order.payment_proofs : [];
  const rejectedProof = [...proofs]
    .reverse()
    .find(
      (item) =>
        String(item?.status || '').toUpperCase() === 'REJECTED' &&
        Boolean(item?.rejection_reason)
    );

  return (
    rejectedProof?.rejection_reason ||
    order?.rejection_reason ||
    order?.admin_note ||
    'Bukti transfer belum sesuai atau kurang jelas.'
  );
}

async function fetchOrderDetail(orderId) {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response?.data?.data ?? response?.data ?? null;
}

export default function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser, refreshMe } = useAuth();

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const {
    data: order,
    isLoading: isOrderLoading,
    isError: isOrderError,
    error: orderError,
    refetch: refetchOrder,
  } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrderDetail(orderId),
    enabled: Boolean(orderId),
    retry: (failureCount, err) => {
      const status = err?.response?.status;
      if ([401, 403, 404, 422, 429].includes(status)) return false;
      return failureCount < 1;
    },
    refetchInterval: (query) => (query.state.status === 'error' ? false : 15000),
  });

  const [proofFile, setProofFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [transferredAmount, setTransferredAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);

  const orderCode = useMemo(() => {
    if (!order) return `#${orderId}`;
    return order.order_code || order.order_number || `#${order.id ?? orderId}`;
  }, [order, orderId]);

  const amountDue = useMemo(() => {
    if (!order) return 0;
    return Number(
      order.price_snapshot ??
        order.group?.price_snapshot ??
        order.total_amount ??
        order.amount ??
        order.price_per_slot ??
        order.plan?.price_per_slot ??
        0
    );
  }, [order]);

  const productInfo = useMemo(() => {
    if (!order) {
      return {
        productName: '-',
        planName: '-',
        groupCode: '-',
        capacitySnapshot: null,
      };
    }

    const productObj =
      order.group?.plan?.product || order.plan?.product || order.product || {};
    const planObj = order.group?.plan || order.plan || {};

    return {
      productName: productObj?.name || order.product_name || '-',
      planName: planObj?.name || order.plan_name || '-',
      groupCode: order.group?.code || order.group_code || '-',
      capacitySnapshot:
        order.group?.capacity_snapshot ?? planObj?.capacity ?? null,
    };
  }, [order]);

  const walletBalance = Number(
    currentUser?.wallet_balance ?? currentUser?.balance ?? currentUser?.wallet?.balance ?? 0
  );
  const canPayWithWallet = amountDue > 0 && walletBalance >= amountDue;

  const canSelfCancel = ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(
    order?.status
  );

  const countdownTarget =
    order?.status === 'REVISION_REQUIRED'
      ? order?.revision_expires_at || order?.hold_expires_at
      : order?.hold_expires_at || order?.revision_expires_at;

  const remainingRevisions = Math.max(
    0,
    3 - Number(order?.rejection_count ?? order?.revision_count ?? 0)
  );

  const rejectionReason = useMemo(() => getLatestRejectedReason(order), [order]);

  const bankAccount = useMemo(() => {
    const bank = order?.payment_instruction || order?.bank_account || {};
    return {
      bankName: bank.bank_name || order?.bank_name || 'BCA',
      accountNumber: bank.account_number || order?.account_number || '1234567890',
      accountHolder:
        bank.account_holder || order?.account_holder || 'PT Barengan Digital Indonesia',
    };
  }, [order]);

  const handleFileSelect = (selectedFile) => {
    setFileError('');
    setFormError('');

    if (!selectedFile) {
      setProofFile(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(selectedFile.type)) {
      setProofFile(null);
      setFileError('Format berkas harus JPG, PNG, WEBP, atau PDF.');
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setProofFile(null);
      setFileError('Ukuran berkas maksimal 2 MB.');
      return;
    }

    setProofFile(selectedFile);
    if (!transferredAmount && amountDue > 0) {
      setTransferredAmount(String(amountDue));
    }
  };

  const uploadProofMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('proof_file', proofFile);
      formData.append('amount_declared', String(Number(transferredAmount)));
      formData.append('idempotency_key', crypto.randomUUID());

      const response = await apiClient.post(
        `/orders/${orderId}/proof`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      );
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      setProofFile(null);
      setTransferredAmount('');
      setFormError('');
      toast.success('Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
      ]);
      await refetchOrder();
    },
    onError: (err) => {
      const msg = resolvePaymentErrorMessage(
        err,
        'Gagal mengunggah bukti pembayaran.'
      );
      setFormError(msg);
      toast.error(msg);
    },
  });

  const switchToWalletMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/orders/${orderId}/switch-to-wallet`, {
        idempotency_key: crypto.randomUUID(),
      });
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      toast.success('Pembayaran menggunakan saldo dompet berhasil.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        refreshMe(),
      ]);
      navigate(`/dashboard/orders/${orderId}`);
    },
    onError: (err) => {
      const msg = resolvePaymentErrorMessage(
        err,
        'Gagal mengganti metode pembayaran ke saldo dompet.'
      );
      setFormError(msg);
      toast.error(msg);
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/orders/${orderId}/cancel`, {
        idempotency_key: crypto.randomUUID(),
      });
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      setIsCancelDialogOpen(false);
      toast.success('Pesanan berhasil dibatalkan.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
      ]);
      navigate('/orders');
    },
    onError: (err) => {
      const msg = resolvePaymentErrorMessage(
        err,
        'Gagal membatalkan pesanan.'
      );
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!proofFile) {
      setFileError(
        'Pilih bukti transfer (JPG, PNG, WEBP, atau PDF, maksimal 2 MB) terlebih dahulu.'
      );
      return;
    }

    const numericAmount = Number(transferredAmount);
    if (!numericAmount || numericAmount <= 0) {
      setFormError('Masukkan nominal transfer yang valid.');
      return;
    }

    await uploadProofMutation.mutateAsync();
  };

  if (isOrderLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <DynamicSeo title="Pembayaran Pesanan — Barengan.id" noindex />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-xl lg:col-span-7" />
          <Skeleton className="h-80 rounded-xl lg:col-span-5" />
        </div>
      </PageContainer>
    );
  }

  if (isOrderError || !order) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Pesanan Tidak Ditemukan — Barengan.id" noindex />
        <EmptyState
          title="Pesanan tidak ditemukan"
          description={resolvePaymentErrorMessage(
            orderError,
            'Data pembayaran pesanan tidak dapat dimuat.'
          )}
          action={
            <Button type="button" onClick={() => navigate('/orders')}>
              Kembali ke Daftar Pesanan
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const isBusy =
    uploadProofMutation.isPending ||
    switchToWalletMutation.isPending ||
    cancelOrderMutation.isPending;

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo
        title={`Pembayaran ${orderCode} — Barengan.id`}
        noindex
      />

      <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0 flex-1">
          <Heading as="h1" className="break-words text-xl font-bold text-slate-900 sm:text-2xl">
            Pembayaran Pesanan {orderCode}
          </Heading>
          <Text className="text-sm text-slate-600">
            Selesaikan pembayaran transfer bank manual sebelum batas waktu berakhir.
          </Text>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {countdownTarget ? (
            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
              <Text as="span" className="text-xs text-slate-500">
                Sisa waktu:
              </Text>
              <Countdown targetTime={countdownTarget} onExpire={() => refetchOrder()} />
            </div>
          ) : null}
          <StatusBadge status={order.status} type="order" />
        </div>
      </div>

      {order.status === 'REVISION_REQUIRED' ? (
        <Alert variant="danger" title="Bukti Pembayaran Ditolak — Perlu Revisi">
          <div className="space-y-1 text-xs">
            <p>
              Alasan penolakan admin:{' '}
              <span className="font-semibold">{rejectionReason}</span>
            </p>
            <p className="font-semibold">
              Sisa kesempatan revisi: {remainingRevisions} kali (maksimal 3 kali).
            </p>
          </div>
        </Alert>
      ) : null}

      {order.status === 'PENDING_VERIFICATION' ? (
        <Alert variant="info" title="Menunggu Verifikasi Admin">
          Bukti pembayaran sudah diterima dan sedang diperiksa oleh tim admin.
        </Alert>
      ) : null}

      {order.status === 'PAID' ? (
        <Alert variant="success" title="Pembayaran Lunas">
          Pembayaran pesanan ini telah terkonfirmasi lunas.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Instruksi Rekening & Form Unggah/Revisi Bukti */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#023E8A]" />
                <Heading as="h2" className="text-base font-semibold text-slate-900">
                  Instruksi Rekening Bank Tujuan
                </Heading>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <Text className="text-xs text-slate-500">Bank &amp; Atas Nama</Text>
                  <Text className="mt-1 text-sm font-semibold text-slate-900">
                    {bankAccount.bankName}
                  </Text>
                  <Text className="break-words text-xs text-slate-600">
                    {bankAccount.accountHolder}
                  </Text>
                </div>

                <CopyField
                  label="Nomor Rekening Tujuan"
                  value={bankAccount.accountNumber}
                />
              </div>

              <CopyField
                label={`Nominal Transfer Tepat (${formatRupiah(amountDue)})`}
                value={String(amountDue)}
              />
            </CardBody>
          </Card>

          {['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(order.status) ? (
            <Card className="border border-slate-200 shadow-none">
              <CardBody className="space-y-4 p-4 sm:p-5">
                <div>
                  <Heading as="h2" className="text-base font-semibold text-slate-900">
                    {order.status === 'REVISION_REQUIRED'
                      ? 'Unggah Ulang Bukti Transfer (Revisi)'
                      : 'Unggah Bukti Transfer'}
                  </Heading>
                  <Text className="text-xs text-slate-600">
                    Unggah struk transfer berformat JPG, PNG, WEBP, atau PDF dengan ukuran maksimal 2 MB.
                  </Text>
                </div>

                <form onSubmit={handleUploadSubmit} className="space-y-4">
                  <FormField label="Berkas Bukti Pembayaran" htmlFor="payment-proof-file">
                    <FileUpload
                      file={proofFile}
                      onChange={handleFileSelect}
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      maxSizeLabel="Maksimal 2 MB (JPG, PNG, WEBP, PDF)"
                      error={fileError}
                    />
                  </FormField>

                  <FormField
                    label="Nominal yang Ditransfer (Rp)"
                    htmlFor="transferred-amount"
                  >
                    <Input
                      id="transferred-amount"
                      type="number"
                      min="1"
                      placeholder={String(amountDue)}
                      value={transferredAmount}
                      onChange={(e) => setTransferredAmount(e.target.value)}
                      required
                    />
                  </FormField>

                  {formError ? (
                    <Alert variant="danger" title="Gagal Memproses">
                      {formError}
                    </Alert>
                  ) : null}

                  <Button type="submit" disabled={isBusy} className="w-full">
                    {uploadProofMutation.isPending
                      ? 'Mengunggah Bukti...'
                      : order.status === 'REVISION_REQUIRED'
                      ? 'Kirim Revisi Bukti Pembayaran'
                      : 'Kirim Bukti Pembayaran'}
                  </Button>
                </form>
              </CardBody>
            </Card>
          ) : null}
        </div>

        {/* Kolom Kanan: Ringkasan & Aksi Pembayaran */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <Heading as="h2" className="text-base font-semibold text-slate-900">
                Ringkasan Tagihan
              </Heading>

              <div className="space-y-2 border-b border-slate-100 pb-4 text-sm">
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Produk
                  </Text>
                  <Text as="span" className="text-right font-semibold text-slate-900">
                    {productInfo.productName}
                  </Text>
                </div>
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Paket
                  </Text>
                  <Text as="span" className="text-right font-medium text-slate-800">
                    {productInfo.planName}
                  </Text>
                </div>
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Kode Grup
                  </Text>
                  <Text as="span" className="font-medium text-slate-800">
                    {productInfo.groupCode}
                  </Text>
                </div>
                {productInfo.capacitySnapshot ? (
                  <div className="flex justify-between gap-2">
                    <Text as="span" className="text-slate-500">
                      Kapasitas Grup
                    </Text>
                    <Text as="span" className="font-medium text-slate-800">
                      {productInfo.capacitySnapshot} Slot
                    </Text>
                  </div>
                ) : null}
                <div className="flex justify-between gap-2">
                  <Text as="span" className="text-slate-500">
                    Saldo Dompet Anda
                  </Text>
                  <Text as="span" className="font-semibold tabular-nums text-slate-900">
                    {formatRupiah(walletBalance)}
                  </Text>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <Text as="span" className="text-sm font-semibold text-slate-700">
                  Total Tagihan
                </Text>
                <Text as="span" className="text-xl font-bold tabular-nums text-[#023E8A]">
                  {formatRupiah(amountDue)}
                </Text>
              </div>

              {canPayWithWallet &&
              ['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(order.status) ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => switchToWalletMutation.mutate()}
                  className="w-full"
                >
                  <Wallet className="mr-2 h-4 w-4" />
                  {switchToWalletMutation.isPending
                    ? 'Memproses Saldo...'
                    : 'Ganti ke Bayar via Saldo'}
                </Button>
              ) : null}

              {canSelfCancel ? (
                <Button
                  type="button"
                  variant="danger"
                  disabled={isBusy}
                  onClick={() => setIsCancelDialogOpen(true)}
                  className="w-full"
                >
                  Batalkan Pesanan
                </Button>
              ) : null}

              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(`/dashboard/orders/${orderId}`)}
                className="w-full"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Lihat Detail Pesanan
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={isCancelDialogOpen}
        onClose={() => setIsCancelDialogOpen(false)}
        onConfirm={() => cancelOrderMutation.mutate()}
        title="Batalkan Pesanan?"
        description="Slot yang sedang di-hold akan dilepas kembali dan pesanan ini akan dibatalkan."
        confirmLabel="Ya, Batalkan Pesanan"
        cancelLabel="Kembali"
        isLoading={cancelOrderMutation.isPending}
      />
    </PageContainer>
  );
}