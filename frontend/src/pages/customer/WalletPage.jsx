import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, ShieldAlert, Wallet } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  FileUpload,
  FormField,
  Heading,
  Input,
  Pagination,
  Skeleton,
  StatCard,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import apiClient from '@/lib/apiClient';

const MIN_TOPUP_AMOUNT = 5000;
const LEDGER_PER_PAGE = 10;

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const LEDGER_TYPE_LABELS = {
  TOPUP: 'Top-Up',
  CHECKOUT_DEBIT: 'Debit Checkout',
  REFUND: 'Refund',
  PAYMENT_CREDIT: 'Kredit Pembayaran',
  ADJUSTMENT: 'Penyesuaian',
};

const LEDGER_STATUS_META = {
  PENDING: { label: 'Menunggu Verifikasi', variant: 'warning' },
  POSTED: { label: 'Tercatat', variant: 'success' },
  REJECTED: { label: 'Ditolak', variant: 'danger' },
};

function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function resolveApiErrorMessage(err, fallbackMessage) {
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
      'Terjadi konflik data atau status transaksi. Silakan muat ulang lalu coba lagi.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk melakukan tindakan ini.'
    );
  }

  return data?.message || err?.message || fallbackMessage;
}

async function fetchWalletData(page = 1) {
  const response = await apiClient.get('/wallet', {
    params: {
      page,
      per_page: LEDGER_PER_PAGE,
    },
  });
  return {
    payload: response?.data?.data ?? response?.data ?? {},
    rawRoot: response?.data ?? {},
  };
}

function normalizeLedgerRows(walletContainer) {
  const dataObj = walletContainer?.payload || {};
  const rawList =
    dataObj?.transactions ??
    dataObj?.ledger ??
    dataObj?.mutations ??
    dataObj?.items ??
    (Array.isArray(dataObj) ? dataObj : []);
  return Array.isArray(rawList) ? rawList : [];
}

function extractPaginationMeta(walletContainer, fallbackPage, rowsLength) {
  const dataObj = walletContainer?.payload || {};
  const rootObj = walletContainer?.rawRoot || {};

  const meta =
    dataObj?.meta ||
    dataObj?.pagination ||
    rootObj?.meta ||
    rootObj?.pagination ||
    {};

  const currentPage = Number(
    meta?.current_page ?? dataObj?.current_page ?? fallbackPage
  );
  const perPage = Number(
    meta?.per_page ?? dataObj?.per_page ?? LEDGER_PER_PAGE
  );
  const total = Number(
    meta?.total ??
      dataObj?.total ??
      (meta?.last_page ? meta.last_page * perPage : rowsLength)
  );
  const lastPage = Number(
    meta?.last_page ??
      dataObj?.last_page ??
      Math.max(1, Math.ceil((total || rowsLength) / Math.max(1, perPage)))
  );

  return {
    currentPage: Math.max(1, currentPage),
    perPage: Math.max(1, perPage),
    total: Math.max(rowsLength, total),
    lastPage: Math.max(1, lastPage),
  };
}

export default function WalletPage() {
  const queryClient = useQueryClient();
  const { user: currentUser, refreshMe } = useAuth();

  const [page, setPage] = useState(1);
  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [formError, setFormError] = useState('');
  const lastSyncedBalanceRef = useRef(null);

  const {
    data: walletContainer,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['wallet', page],
    queryFn: () => fetchWalletData(page),
  });

  const walletPayload = walletContainer?.payload;

  // Sinkronkan saldo Navbar (AuthContext) hanya bila saldo backend berbeda dari state AuthContext
  useEffect(() => {
    const rawWalletBalance = walletPayload?.balance ?? walletPayload?.wallet_balance;
    if (rawWalletBalance === undefined || rawWalletBalance === null) return;

    const normalized = Number(rawWalletBalance);
    const authBalance = Number(currentUser?.balance ?? NaN);
    const balanceKey = String(rawWalletBalance);

    if (
      !Number.isNaN(normalized) &&
      normalized !== authBalance &&
      lastSyncedBalanceRef.current !== balanceKey
    ) {
      lastSyncedBalanceRef.current = balanceKey;
      refreshMe();
    }
  }, [walletPayload?.balance, walletPayload?.wallet_balance, currentUser?.balance, refreshMe]);

  const balance = useMemo(() => {
    const dataObj = walletPayload || {};
    return Number(
      dataObj?.balance ??
        dataObj?.wallet_balance ??
        currentUser?.wallet_balance ??
        currentUser?.balance ??
        currentUser?.wallet?.balance ??
        0
    );
  }, [walletPayload, currentUser]);

  const allLedgerItems = useMemo(
    () => normalizeLedgerRows(walletContainer),
    [walletContainer]
  );

  const paginationMeta = useMemo(
    () => extractPaginationMeta(walletContainer, page, allLedgerItems.length),
    [walletContainer, page, allLedgerItems.length]
  );

  const displayedLedgerItems = useMemo(() => {
    if (allLedgerItems.length > paginationMeta.perPage) {
      const startIndex = (paginationMeta.currentPage - 1) * paginationMeta.perPage;
      return allLedgerItems.slice(startIndex, startIndex + paginationMeta.perPage);
    }
    return allLedgerItems;
  }, [allLedgerItems, paginationMeta]);

  const handleFileChange = (selectedFile) => {
    setFileError('');
    setFormError('');

    if (!selectedFile) {
      setProofFile(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(selectedFile.type)) {
      setProofFile(null);
      setFileError('Format bukti transfer harus JPG, PNG, WEBP, atau PDF.');
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setProofFile(null);
      setFileError('Ukuran bukti transfer maksimal 2 MB.');
      return;
    }

    setProofFile(selectedFile);
  };

  const topupMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('amount', String(Number(amountInput)));
      formData.append('amount_declared', String(Number(amountInput)));
      formData.append('proof_file', proofFile);
      formData.append('idempotency_key', crypto.randomUUID());

      const response = await apiClient.post('/wallet/topup', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      setAmountInput('');
      setProofFile(null);
      setFileError('');
      setFormError('');
      setIsTopupOpen(false);
      setPage(1);
      toast.success(
        'Permintaan Top-Up terkirim (status PENDING) dan menunggu verifikasi admin.'
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ]);
      await refetch();
      await refreshMe();
    },
    onError: (err) => {
      const msg = resolveApiErrorMessage(err, 'Gagal mengajukan top-up saldo.');
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleTopupSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const numericAmount = Number(amountInput);
    if (!numericAmount || numericAmount < MIN_TOPUP_AMOUNT) {
      setFormError(
        `Minimal top-up saldo adalah ${formatRupiah(MIN_TOPUP_AMOUNT)}.`
      );
      return;
    }

    if (!proofFile) {
      setFileError(
        'Unggah bukti transfer terlebih dahulu (JPG, PNG, WEBP, atau PDF, maks 2 MB).'
      );
      return;
    }

    await topupMutation.mutateAsync();
  };

  if (isLoading) {
    return (
      <PageContainer className="space-y-6 py-6">
        <DynamicSeo title="Dompet & Mutasi Saldo — Barengan.id" noindex />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageContainer>
    );
  }

  if (isError) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Dompet & Mutasi Saldo — Barengan.id" noindex />
        <EmptyState
          title="Gagal memuat data dompet"
          description={resolveApiErrorMessage(
            error,
            'Saldo dan riwayat mutasi dompet belum dapat dimuat.'
          )}
          action={
            <Button type="button" onClick={() => refetch()}>
              Coba Muat Ulang
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo title="Dompet & Mutasi Saldo — Barengan.id" noindex />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Heading as="h1" className="text-2xl font-bold text-slate-900">
            Dompet Saya
          </Heading>
          <Text className="text-sm text-slate-600">
            Kelola saldo kredit patungan, ajukan top-up, dan pantau mutasi ledger.
          </Text>
        </div>

        <Button
          type="button"
          onClick={() => {
            setFormError('');
            setIsTopupOpen((prev) => !prev);
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          {isTopupOpen ? 'Tutup Form Top-Up' : 'Top-Up Saldo'}
        </Button>
      </div>

      <Alert variant="info" title="Kebijakan Saldo Dompet">
        <div className="flex items-start gap-2 text-xs">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Saldo hanya untuk kredit belanja di Barengan.id (tanpa withdraw). Minimal
            top-up {formatRupiah(MIN_TOPUP_AMOUNT)}. Dana refund dari transaksi yang
            memenuhi syarat juga dikreditkan ke saldo dompet ini.
          </span>
        </div>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Saldo Dompet Saat Ini"
          value={formatRupiah(balance)}
          icon={<Wallet className="h-5 w-5 text-[#023E8A]" />}
          helperText="Dapat digunakan saat checkout atau ganti metode pembayaran"
        />
      </div>

      {isTopupOpen ? (
        <Card className="border border-slate-200 shadow-none">
          <CardBody className="space-y-4 p-5">
            <div>
              <Heading as="h2" className="text-base font-semibold text-slate-900">
                Form Top-Up Saldo Dompet
              </Heading>
              <Text className="text-xs text-slate-600">
                Minimal top-up {formatRupiah(MIN_TOPUP_AMOUNT)}. Masukkan nominal
                transfer dan unggah bukti pembayaran (maksimal 2 MB).
              </Text>
            </div>

            <form onSubmit={handleTopupSubmit} className="space-y-4">
              <FormField
                label={`Nominal Top-Up (Rp, Min. ${formatRupiah(MIN_TOPUP_AMOUNT)})`}
                htmlFor="topup-amount"
              >
                <Input
                  id="topup-amount"
                  type="number"
                  min={MIN_TOPUP_AMOUNT}
                  step="1"
                  required
                  placeholder="Contoh: 50000 (min. 5000)"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                />
              </FormField>

              <FormField label="Bukti Transfer" htmlFor="topup-proof-file">
                <FileUpload
                  file={proofFile}
                  onChange={handleFileChange}
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  maxSizeLabel="Maksimal 2 MB (JPG, PNG, WEBP, PDF)"
                  error={fileError}
                />
              </FormField>

              {formError ? (
                <Alert variant="danger" title="Gagal Mengajukan Top-Up">
                  {formError}
                </Alert>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={topupMutation.isPending}
                  onClick={() => setIsTopupOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={topupMutation.isPending}>
                  {topupMutation.isPending
                    ? 'Mengirim Top-Up...'
                    : 'Kirim Permintaan Top-Up'}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card className="border border-slate-200 shadow-none">
        <CardBody className="space-y-4 p-5">
          <Heading as="h2" className="text-base font-semibold text-slate-900">
            Riwayat Mutasi Ledger
          </Heading>

          {displayedLedgerItems.length === 0 ? (
            <EmptyState
              title="Belum ada mutasi saldo"
              description="Riwayat top-up, debit checkout, dan refund akan tampil di sini."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2.5">Tanggal</th>
                      <th className="px-3 py-2.5">Jenis</th>
                      <th className="px-3 py-2.5">Keterangan</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedLedgerItems.map((entry, idx) => {
                      const rawType = String(
                        entry?.type || entry?.entry_type || 'ADJUSTMENT'
                      ).toUpperCase();
                      const rawStatus = String(
                        entry?.status || 'POSTED'
                      ).toUpperCase();
                      const amount = Number(entry?.amount ?? 0);
                      const isDebit = rawType === 'CHECKOUT_DEBIT' || amount < 0;
                      const createdLabel = entry?.created_at
                        ? new Date(entry.created_at).toLocaleString('id-ID')
                        : '-';

                      return (
                        <tr
                          key={entry?.id ?? `${rawType}-${createdLabel}-${idx}`}
                          className="hover:bg-slate-50/60"
                        >
                          <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600">
                            {createdLabel}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <Badge>{LEDGER_TYPE_LABELS[rawType] || rawType}</Badge>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-700">
                            {entry?.description ||
                              entry?.note ||
                              entry?.reference_code ||
                              '-'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            {(() => {
                              const statusMeta = LEDGER_STATUS_META[rawStatus] || {
                                label: rawStatus,
                                variant: 'neutral',
                              };
                              return (
                                <Badge variant={statusMeta.variant}>
                                  {statusMeta.label}
                                </Badge>
                              );
                            })()}
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-3 text-right text-xs font-semibold tabular-nums ${
                              isDebit ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            {isDebit ? '-' : '+'}
                            {formatRupiah(Math.abs(amount))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {paginationMeta.lastPage > 1 ||
              paginationMeta.total > paginationMeta.perPage ? (
                <div className="pt-2">
                  <Pagination
                    currentPage={paginationMeta.currentPage}
                    totalPages={paginationMeta.lastPage}
                    totalItems={paginationMeta.total}
                    pageSize={paginationMeta.perPage}
                    onPageChange={(nextPage) => setPage(nextPage)}
                  />
                </div>
              ) : null}
            </>
          )}
        </CardBody>
      </Card>
    </PageContainer>
  );
}