import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  useOrderVerificationQueue,
  useApproveOrderVerification,
  useRejectOrderVerification,
} from '@/features/admin-verification/hooks';
import { fetchPrivateProofImageBlobUrl } from '@/features/admin-verification/api';

const REJECT_REASON_OPTIONS = [
  { value: 'Foto Buram', label: 'Foto Buram' },
  { value: 'Rekening Salah', label: 'Rekening Salah' },
  { value: 'Nominal Kurang', label: 'Nominal Kurang' },
  { value: 'Bukti Tidak Valid', label: 'Bukti Tidak Valid' },
];

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function resolveDeadlineRaw(item) {
  return (
    item?.deadline_at ||
    item?.order?.revision_expires_at ||
    item?.order?.hold_expires_at ||
    item?.order?.group?.grace_ends_at ||
    item?.order?.group?.expires_at ||
    item?.hold_expires_at ||
    item?.expires_at ||
    item?.group?.deadline_at ||
    null
  );
}

function resolveExpectedAmount(item) {
  return Number(
    item?.amount_expected ??
      item?.expected_amount ??
      item?.order?.price_snapshot ??
      item?.order?.group?.price_snapshot ??
      item?.amount ??
      0
  );
}

function resolveOrderCode(item) {
  return (
    item?.order_code ||
    item?.order?.order_code ||
    item?.order?.code ||
    `Order #${item?.order_id || item?.id}`
  );
}

function resolveGroupLabel(item) {
  return (
    item?.group?.code ||
    item?.order?.group?.code ||
    item?.group?.name ||
    item?.plan?.name ||
    ''
  );
}

function getDeadlineTimestamp(item) {
  const rawDate = resolveDeadlineRaw(item) || item?.created_at || null;
  if (!rawDate) return Number.MAX_SAFE_INTEGER;
  const ts = new Date(rawDate).getTime();
  return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
}

function formatDeadline(item) {
  const rawDate = resolveDeadlineRaw(item);
  if (!rawDate) return '-';
  const dateObj = new Date(rawDate);
  if (Number.isNaN(dateObj.getTime())) return String(rawDate);
  return dateObj.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminVerificationPage() {
  const { data: verifications = [], isLoading } = useOrderVerificationQueue();
  const approveMutation = useApproveOrderVerification();
  const rejectMutation = useRejectOrderVerification();

  const [forbiddenAlert, setForbiddenAlert] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Preview Bukti Privat (Blob URL)
  const [previewItem, setPreviewItem] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Modal Approve
  const [approveTarget, setApproveTarget] = useState(null);
  const [amountReceived, setAmountReceived] = useState('');
  const [approveError, setApproveError] = useState('');

  // Modal Reject
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('Foto Buram');
  const [moneyAlreadyReceived, setMoneyAlreadyReceived] = useState(false);
  const [rejectAmountReceived, setRejectAmountReceived] = useState('');
  const [rejectNote, setRejectNote] = useState('');

  const sortedQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = verifications.filter((item) => {
      if (!q) return true;
      const orderCode = String(resolveOrderCode(item)).toLowerCase();
      const userName = String(item.user?.name || item.customer_name || '').toLowerCase();
      const groupName = String(resolveGroupLabel(item)).toLowerCase();
      return orderCode.includes(q) || userName.includes(q) || groupName.includes(q);
    });

    return [...filtered].sort(
      (a, b) => getDeadlineTimestamp(a) - getDeadlineTimestamp(b)
    );
  }, [verifications, searchQuery]);

  function clearPreviewObjectUrl(urlToRevoke) {
    if (urlToRevoke) {
      URL.revokeObjectURL(urlToRevoke);
    }
  }

  useEffect(() => {
    return () => {
      clearPreviewObjectUrl(previewUrl);
    };
  }, [previewUrl]);

  async function handleOpenPreview(item) {
    setForbiddenAlert('');
    setPreviewError('');
    setPreviewItem(item);
    setIsLoadingPreview(true);

    clearPreviewObjectUrl(previewUrl);
    setPreviewUrl('');

    try {
      const proofId = item.proof_id || item.payment_proof_id || item.id;
      const customEndpoint =
        item.proof_image_endpoint || item.image_endpoint || '';
      const objectUrl = await fetchPrivateProofImageBlobUrl(
        proofId,
        customEndpoint
      );
      setPreviewUrl(objectUrl);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403) {
        const msg =
          err?.response?.data?.message ||
          'Akses ditolak (403 Forbidden): Anda tidak diizinkan mengakses bukti order milik sendiri.';
        setForbiddenAlert(msg);
        setPreviewError(msg);
      } else {
        setPreviewError(
          err?.response?.data?.message ||
            'Gagal memuat gambar bukti transfer privat.'
        );
      }
    } finally {
      setIsLoadingPreview(false);
    }
  }

  function handleClosePreview() {
    clearPreviewObjectUrl(previewUrl);
    setPreviewUrl('');
    setPreviewItem(null);
    setPreviewError('');
    setIsLoadingPreview(false);
  }

  function handleOpenApprove(item) {
    setForbiddenAlert('');
    setApproveError('');
    const expected = resolveExpectedAmount(item);
    setApproveTarget(item);
    setAmountReceived(String(expected));
  }

  function handleCloseApprove() {
    setApproveTarget(null);
    setAmountReceived('');
    setApproveError('');
  }

  async function handleSubmitApprove(event) {
    event.preventDefault();
    if (!approveTarget) return;

    const numericAmount = Number(amountReceived);
    if (Number.isNaN(numericAmount) || numericAmount < 0) return;

    try {
      await approveMutation.mutateAsync({
        id: approveTarget.id,
        payload: {
          amount_received: numericAmount,
        },
      });
      handleCloseApprove();
} catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal memproses approval order.';
      if (status === 403) {
        const forbiddenMsg =
          err?.response?.data?.message ||
          '403 Forbidden: Admin tidak diperbolehkan menyetujui order miliknya sendiri.';
        setApproveError(forbiddenMsg);
        setForbiddenAlert(forbiddenMsg);
      } else {
        setApproveError(msg);
      }
    }
  }

  function handleOpenReject(item) {
    setForbiddenAlert('');
    setRejectTarget(item);
    setRejectReason('Foto Buram');
    setMoneyAlreadyReceived(false);
    setRejectAmountReceived('');
    setRejectNote('');
  }

  function handleCloseReject() {
    setRejectTarget(null);
    setRejectReason('Foto Buram');
    setMoneyAlreadyReceived(false);
    setRejectAmountReceived('');
    setRejectNote('');
  }

  async function handleSubmitReject(event) {
    event.preventDefault();
    if (!rejectTarget) return;

    const numericReceived = moneyAlreadyReceived
      ? Number(rejectAmountReceived)
      : 0;
    if (
      moneyAlreadyReceived &&
      (Number.isNaN(numericReceived) || numericReceived <= 0)
    ) {
      return;
    }

    try {
      const payload = {
        rejection_reason: rejectReason,
        reason: rejectReason,
        amount_received: numericReceived,
        money_already_received: Boolean(moneyAlreadyReceived),
      };
      if (rejectNote.trim()) {
        payload.note = rejectNote.trim();
      }

      await rejectMutation.mutateAsync({
        id: rejectTarget.id,
        payload,
      });
      handleCloseReject();
    } catch (err) {
      if (err?.response?.status === 403) {
        setForbiddenAlert(
          err?.response?.data?.message ||
            '403 Forbidden: Admin tidak diperbolehkan memverifikasi ordernya sendiri.'
        );
        handleCloseReject();
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Antrean Verifikasi Pembayaran Order (FIFO)
          </h1>
          <p className="text-sm text-slate-500">
            Diproses berurutan berdasarkan tenggat grup atau hold terdekat.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Link
            to="/admin/topup-verifications"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#023E8A] hover:bg-slate-50"
          >
            Antrean Top-Up Saldo
          </Link>
          <div className="w-full sm:w-72">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari kode order, user, atau grup..."
            />
          </div>
        </div>
      </div>

      {forbiddenAlert && (
        <Alert variant="danger" title="403 Forbidden">
          {forbiddenAlert}
        </Alert>
      )}

      <Card className="shadow-none">
        <CardBody>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Urutan / Tenggat</th>
                  <th className="px-3 py-2.5">Order & User</th>
                  <th className="px-3 py-2.5">Nominal Diharapkan</th>
                  <th className="px-3 py-2.5">Status & Hash</th>
                  <th className="px-3 py-2.5">Bukti</th>
                  <th className="px-3 py-2.5 text-right">Keputusan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Memuat antrean verifikasi order...
                    </td>
                  </tr>
                ) : sortedQueue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Tidak ada antrean verifikasi order saat ini.
                    </td>
                  </tr>
                ) : (
                  sortedQueue.map((item, idx) => {
                    const expectedAmount = resolveExpectedAmount(item);
                    const declaredAmount = Number(item.amount_declared ?? 0);
                    const groupLabel = resolveGroupLabel(item);
                    const isDuplicateHash = Boolean(item.is_duplicate_hash);
                    const statusVal = item.status || 'PENDING';

                    return (
                      <tr key={item.id} className="align-top hover:bg-slate-50/80">
                        <td className="px-3 py-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">#{idx + 1}</p>
                          <p className="text-xs text-slate-500">{formatDeadline(item)}</p>
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-900">
                            {resolveOrderCode(item)}
                          </p>
                          <p className="text-xs text-slate-600">
                            {item.user?.name || item.customer_name || '-'}
                          </p>
                          {groupLabel && (
                            <p className="text-xs text-slate-500">
                              {groupLabel}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <p className="font-medium text-slate-900">
                            {formatRupiah(expectedAmount)}
                          </p>
                          {declaredAmount > 0 && (
                            <p className="text-xs text-slate-500">
                              Diklaim: {formatRupiah(declaredAmount)}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={statusVal} />
                            {isDuplicateHash && (
                              <span className="inline-flex items-center rounded-md bg-rose-600 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
                                DUPLICATE_HASH
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <Button
                            type="button"
                            variant="secondary"
                            className="shadow-none"
                            onClick={() => handleOpenPreview(item)}
                          >
                            Lihat Bukti
                          </Button>
                        </td>

                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              type="button"
                              className="shadow-none"
                              onClick={() => handleOpenApprove(item)}
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              className="shadow-none"
                              onClick={() => handleOpenReject(item)}
                            >
                              Reject
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* Modal Preview Gambar Bukti Privat */}
      <Modal
        isOpen={Boolean(previewItem)}
        onClose={handleClosePreview}
        title={
          previewItem
            ? `Preview Bukti Transfer — ${resolveOrderCode(previewItem)}`
            : 'Preview Bukti Transfer'
        }
      >
        <div className="space-y-4">
          {previewItem?.is_duplicate_hash && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3">
              <span className="inline-flex items-center rounded-md bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                DUPLICATE_HASH
              </span>
              <p className="text-xs font-medium text-rose-800">
                Hash file bukti ini terdeteksi identik dengan unggahan sebelumnya.
              </p>
            </div>
          )}

          {isLoadingPreview ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Memuat gambar bukti transfer privat...
            </p>
          ) : previewError ? (
            <Alert variant="danger" title="Gagal Memuat Bukti">
              {previewError}
            </Alert>
          ) : previewUrl ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <img
                src={previewUrl}
                alt="Bukti Transfer Order"
                className="max-h-[420px] w-full object-contain"
              />
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="shadow-none"
              onClick={handleClosePreview}
            >
              Tutup Preview
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Approve */}
      <Modal
        isOpen={Boolean(approveTarget)}
        onClose={handleCloseApprove}
        title="Approve Pembayaran Order"
      >
        <form onSubmit={handleSubmitApprove} className="space-y-4">
          {approveError && (
            <Alert variant="danger" title="Penolakan Verifikasi">
              {approveError}
            </Alert>
          )}
          <p className="text-xs text-slate-600">
            Nominal diharapkan:{' '}
            <span className="font-semibold text-slate-900">
              {formatRupiah(resolveExpectedAmount(approveTarget))}
            </span>
            . Jika nominal diterima lebih akan otomatis masuk saldo, atau jika kurang akan dicatat sebagai PAYMENT_CREDIT.
          </p>

          <FormField label="Nominal Diterima (amount_received)">
            <Input
              type="number"
              min={0}
              value={amountReceived}
              onChange={(event) => setAmountReceived(event.target.value)}
              required
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="shadow-none"
              onClick={handleCloseApprove}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="shadow-none"
              disabled={approveMutation.isPending}
            >
              {approveMutation.isPending ? 'Memproses...' : 'Konfirmasi Approve'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Reject */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={handleCloseReject}
        title="Reject Bukti Pembayaran Order"
      >
        <form onSubmit={handleSubmitReject} className="space-y-4">
          <FormField label="Alasan Penolakan Baku">
            <Select
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              options={REJECT_REASON_OPTIONS}
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(moneyAlreadyReceived)}
              onChange={(event) => {
                const checked = event.target.checked;
                setMoneyAlreadyReceived(checked);
                if (!checked) {
                  setRejectAmountReceived('');
                }
              }}
              className="h-4 w-4 rounded border-slate-300 text-[#023E8A] focus:ring-[#023E8A]"
            />
            <span>Uang kurang telanjur masuk rekening?</span>
          </label>

          {moneyAlreadyReceived && (
            <FormField
              label="Nominal Masuk Rekening (Rp)"
              hint="Nominal ini akan dicatat ke saldo customer sebagai PAYMENT_CREDIT."
            >
              <Input
                type="number"
                min="1"
                step="1"
                required
                value={rejectAmountReceived}
                onChange={(event) => setRejectAmountReceived(event.target.value)}
                placeholder="Contoh: 20000"
              />
            </FormField>
          )}

          <FormField label="Catatan Admin (Opsional)">
            <Input
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
              placeholder="Contoh: Transfer masuk Rp 20.000, kurang Rp 5.000."
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="shadow-none"
              onClick={handleCloseReject}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="shadow-none"
              disabled={rejectMutation.isPending}
            >
              {rejectMutation.isPending ? 'Menolak...' : 'Konfirmasi Reject'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
