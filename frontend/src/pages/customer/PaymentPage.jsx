import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertCircle, CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  CopyField,
  Countdown,
  EmptyState,
  FileUpload,
  FormField,
  Input,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

async function fetchOrderDetail(orderId) {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response?.data?.data ?? response?.data ?? null;
}

async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response?.data?.data ?? response?.data ?? null;
}

export default function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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
    refetchInterval: 15000,
  });

  const { data: currentUser } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchCurrentUser,
    retry: false,
  });

  const [proofFile, setProofFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [transferredAmount, setTransferredAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);

  const amountDue = useMemo(() => {
    if (!order) return 0;
    return Number(
      order.total_amount ??
        order.amount ??
        order.price_per_slot ??
        order.plan?.price_per_slot ??
        0
    );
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

  const bankAccount = useMemo(() => {
    const bank = order?.payment_instruction || order?.bank_account || {};
    return {
      bankName: bank.bank_name || order?.bank_name || 'BCA',
      accountNumber: bank.account_number || order?.account_number || '1234567890',
      accountHolder: bank.account_holder || order?.account_holder || 'PT Barengan Digital Indonesia',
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
      setFileError('Format berkas harus JPG, PNG, atau PDF.');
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
      formData.append('proof', proofFile);
      formData.append('amount', String(Number(transferredAmount)));
      formData.append('idempotency_key', crypto.randomUUID());

      const response = await apiClient.post(
        `/orders/${orderId}/payment-proof`,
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
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      await refetchOrder();
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengunggah bukti pembayaran.';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const switchToWalletMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/orders/${orderId}/pay-with-wallet`, {
        idempotency_key: crypto.randomUUID(),
      });
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      toast.success('Pembayaran menggunakan saldo dompet berhasil.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ]);
      navigate(`/dashboard/orders/${orderId}`);
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengganti metode pembayaran ke saldo dompet.';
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
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      navigate('/orders');
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal membatalkan pesanan.';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!proofFile) {
      setFileError('Pilih bukti transfer (JPG, PNG, atau PDF, maksimal 2 MB) terlebih dahulu.');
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
        <EmptyState
          title="Pesanan tidak ditemukan"
          description={
            orderError?.response?.data?.message ||
            orderError?.message ||
            'Data pembayaran pesanan tidak dapat dimuat.'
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

  const isBusy =
    uploadProofMutation.isPending ||
    switchToWalletMutation.isPending ||
    cancelOrderMutation.isPending;

  return (
    <PageContainer className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Pembayaran Pesanan #{order.order_number || order.id}
          </h1>
          <p className="text-sm text-slate-600">
            Selesaikan pembayaran transfer bank manual sebelum batas waktu berakhir.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {countdownTarget ? (
            <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
              <span className="text-xs text-slate-500">Sisa waktu:</span>
              <Countdown targetTime={countdownTarget} onExpire={() => refetchOrder()} />
            </div>
          ) : null}
          <StatusBadge status={order.status} />
        </div>
      </div>

      {order.status === 'REVISION_REQUIRED' ? (
        <Alert variant="danger" title="Bukti Pembayaran Ditolak — Perlu Revisi">
          <div className="space-y-1 text-xs">
            <p>
              Alasan penolakan admin:{' '}
              <span className="font-semibold">
                {order.rejection_reason ||
                  order.admin_note ||
                  'Bukti transfer belum sesuai atau kurang jelas.'}
              </span>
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
          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#023E8A]" />
              <h2 className="text-base font-semibold text-slate-900">
                Instruksi Rekening Bank Tujuan
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs text-slate-500">Bank & Atas Nama</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {bankAccount.bankName}
                </p>
                <p className="text-xs text-slate-600">{bankAccount.accountHolder}</p>
              </div>

              <CopyField
                label="Nomor Rekening Tujuan"
                value={bankAccount.accountNumber}
              />
            </div>

            <CopyField
              label="Nominal Transfer Tepat"
              value={String(amountDue)}
              displayValue={formatRupiah(amountDue)}
            />
          </Card>

          {['AWAITING_PAYMENT', 'REVISION_REQUIRED'].includes(order.status) ? (
            <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {order.status === 'REVISION_REQUIRED'
                    ? 'Unggah Ulang Bukti Transfer (Revisi)'
                    : 'Unggah Bukti Transfer'}
                </h2>
                <p className="text-xs text-slate-600">
                  Unggah struk transfer berformat JPG, PNG, atau PDF dengan ukuran maksimal 2 MB.
                </p>
              </div>

              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <FormField label="Berkas Bukti Pembayaran" htmlFor="payment-proof-file">
                  <FileUpload
                    file={proofFile}
                    onChange={handleFileSelect}
                    accept="image/jpeg,image/png,application/pdf"
                    maxSizeLabel="Maksimal 2 MB (JPG, PNG, PDF)"
                    error={fileError}
                  />
                </FormField>

                <FormField label="Nominal yang Ditransfer (Rp)" htmlFor="transferred-amount">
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
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <Button type="submit" disabled={isBusy} className="w-full">
                  {uploadProofMutation.isPending
                    ? 'Mengunggah Bukti...'
                    : order.status === 'REVISION_REQUIRED'
                    ? 'Kirim Revisi Bukti Pembayaran'
                    : 'Kirim Bukti Pembayaran'}
                </Button>
              </form>
            </Card>
          ) : null}
        </div>

        {/* Kolom Kanan: Ringkasan & Aksi Pembayaran */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-4 border border-slate-200 p-5 shadow-none">
            <h2 className="text-base font-semibold text-slate-900">Ringkasan Tagihan</h2>

            <div className="space-y-2 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Produk</span>
                <span className="font-semibold text-slate-900">
                  {order.product?.name || order.product_name || '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Paket</span>
                <span className="font-medium text-slate-800">
                  {order.plan?.name || order.plan_name || '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kode Grup</span>
                <span className="font-medium text-slate-800">
                  {order.group?.code || order.group_code || '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Saldo Dompet Anda</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatRupiah(walletBalance)}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-slate-700">Total Tagihan</span>
              <span className="text-xl font-bold tabular-nums text-[#023E8A]">
                {formatRupiah(amountDue)}
              </span>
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