import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { MessageSquareWarning } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  FormField,
  Heading,
  Input,
  Select,
  Skeleton,
  Text,
  Textarea,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

const ELIGIBLE_ORDER_STATUSES = ['ACTIVE', 'COMPLETED'];
const MAX_ORDER_PAGES = 20;

const COMPLAINT_CATEGORIES = [
  { value: 'PASSWORD_CHANGED', label: 'Password Akun Berubah / Tidak Bisa Login' },
  { value: 'INVITE_NOT_RECEIVED', label: 'Undangan (Invite) Belum Masuk' },
  { value: 'ACCESS_REVOKED', label: 'Akses Terputus Sebelum Masa Aktif Habis' },
  { value: 'OTHER', label: 'Kendala Lainnya' },
];

const COMPLAINT_STATUS_META = {
  OPEN: { label: 'Terbuka', variant: 'warning' },
  IN_PROGRESS: { label: 'Diproses Admin', variant: 'info' },
  RESOLVED: { label: 'Selesai', variant: 'success' },
  CLOSED: { label: 'Ditutup', variant: 'neutral' },
};

function resolveComplaintErrorMessage(err, fallbackMessage) {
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
      'Terjadi konflik data atau status komplain. Muat ulang halaman lalu coba kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk mengakses atau mengirim komplain pesanan ini.'
    );
  }

  return data?.message || err?.message || fallbackMessage;
}

function extractOrdersFromResponse(resData) {
  const payload = resData?.data ?? resData ?? {};
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  const meta = payload?.meta || resData?.meta || {};
  const currentPage = Number(meta?.current_page ?? payload?.current_page ?? 1);
  const lastPage = Number(meta?.last_page ?? payload?.last_page ?? 1);

  return {
    list,
    currentPage: Math.max(1, currentPage),
    lastPage: Math.max(1, lastPage),
  };
}

async function fetchAllEligibleOrders() {
  const collected = [];
  let page = 1;
  let lastPage = 1;

  while (page <= lastPage && page <= MAX_ORDER_PAGES) {
    const response = await apiClient.get('/orders', {
      params: {
        page,
        per_page: 50,
      },
    });

    const parsed = extractOrdersFromResponse(response?.data);
    if (parsed.list.length === 0) {
      break;
    }

    collected.push(...parsed.list);
    lastPage = parsed.lastPage;
    page += 1;
  }

  const seenIds = new Set();
  return collected.filter((order) => {
    const idKey = String(order?.id ?? '');
    if (!idKey || seenIds.has(idKey)) return false;
    seenIds.add(idKey);
    return ELIGIBLE_ORDER_STATUSES.includes(String(order?.status || '').toUpperCase());
  });
}

async function fetchComplaints() {
  const response = await apiClient.get('/complaints');
  const raw = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
}

export default function ComplaintsPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialOrderId = searchParams.get('orderId') || searchParams.get('order') || '';

  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId);
  const [category, setCategory] = useState('PASSWORD_CHANGED');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const { data: eligibleOrders = [], isLoading: isOrdersLoading } = useQuery({
    queryKey: ['orders', 'complaint-eligible', 'all-pages'],
    queryFn: fetchAllEligibleOrders,
  });

  const {
    data: complaints = [],
    isLoading: isComplaintsLoading,
    isError: isComplaintsError,
    error: complaintsError,
    refetch: refetchComplaints,
  } = useQuery({
    queryKey: ['complaints'],
    queryFn: fetchComplaints,
  });

  const activeOrderSelection = useMemo(() => {
    if (selectedOrderId) return selectedOrderId;
    return eligibleOrders[0]?.id ? String(eligibleOrders[0].id) : '';
  }, [selectedOrderId, eligibleOrders]);

  const orderOptions = useMemo(
    () =>
      eligibleOrders.map((order) => {
        const code = order.order_code || order.order_number || `#${order.id}`;
        const productName =
          order.group?.plan?.product?.name ||
          order.product?.name ||
          order.product_name ||
          'Paket';
        return {
          value: String(order.id),
          label: `${code} — ${productName} (${order.status})`,
        };
      }),
    [eligibleOrders]
  );

  const createComplaintMutation = useMutation({
    mutationFn: async () => {
      const categoryLabel =
        COMPLAINT_CATEGORIES.find((opt) => opt.value === category)?.label || category;

      // Kategori disertakan secara informatif pada teks deskripsi karena field kategori/lampiran
      // belum diproses tersendiri oleh endpoint backend saat ini.
      const composedDescription = `[Kategori: ${categoryLabel}] ${description.trim()}`;

      const payload = {
        order_id: Number.isNaN(Number(activeOrderSelection))
          ? activeOrderSelection
          : Number(activeOrderSelection),
        subject: subject.trim(),
        description: composedDescription,
      };

      const response = await apiClient.post('/complaints', payload);
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      setSubject('');
      setDescription('');
      setFormError('');
      toast.success('Pengaduan berhasil dikirim. Tim admin akan meninjau laporanmu.');
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refetchComplaints();
    },
    onError: (err) => {
      const msg = resolveComplaintErrorMessage(
        err,
        'Gagal mengirimkan pengaduan.'
      );
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!activeOrderSelection) {
      setFormError(
        'Pilih pesanan berstatus ACTIVE atau COMPLETED terlebih dahulu.'
      );
      return;
    }

    if (!subject.trim()) {
      setFormError('Judul pengaduan wajib diisi.');
      return;
    }

    if (!description.trim()) {
      setFormError('Rincian kendala wajib diisi.');
      return;
    }

    await createComplaintMutation.mutateAsync();
  };

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo title="Pusat Komplain & Kendala — Barengan.id" noindex />

      <div>
        <Heading as="h1" className="text-2xl font-bold text-slate-900">
          Komplain &amp; Bantuan Pesanan
        </Heading>
        <Text className="text-sm text-slate-600">
          Laporkan kendala akses untuk pesanan berstatus ACTIVE atau COMPLETED dan pantau
          balasan admin.
        </Text>
      </div>

      <Alert variant="info" title="Catatan Pengiriman Kategori & Lampiran">
        <span className="text-xs">
          Saat ini backend belum memproses kolom kategori terpisah maupun unggahan lampiran
          file pada tiket komplain. Pilihan kategori akan dicantumkan otomatis ke dalam
          deskripsi laporan, dan lampiran file tidak dikirim agar tidak menimbulkan kesan
          lampiran tersimpan.
        </span>
      </Alert>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Form Pengaduan */}
        <div className="lg:col-span-6">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <MessageSquareWarning className="h-4 w-4 text-[#023E8A]" />
                <Heading as="h2" className="text-base font-semibold text-slate-900">
                  Buat Pengaduan Baru
                </Heading>
              </div>

              {isOrdersLoading ? (
                <Skeleton className="h-48 w-full rounded-xl" />
              ) : eligibleOrders.length === 0 ? (
                <Alert variant="info" title="Belum Ada Pesanan Memenuhi Syarat">
                  Pengaduan hanya dapat diajukan untuk pesanan berstatus ACTIVE atau COMPLETED.
                </Alert>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <FormField
                    label="Pilih Pesanan (ACTIVE / COMPLETED)"
                    htmlFor="complaint-order"
                  >
                    <Select
                      id="complaint-order"
                      value={activeOrderSelection}
                      options={orderOptions}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Jenis Kendala" htmlFor="complaint-category">
                    <Select
                      id="complaint-category"
                      value={category}
                      options={COMPLAINT_CATEGORIES}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Ringkasan Masalah" htmlFor="complaint-subject">
                    <Input
                      id="complaint-subject"
                      type="text"
                      required
                      placeholder="Contoh: Password akun berubah / invite belum masuk"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Detail Kendala" htmlFor="complaint-description">
                    <Textarea
                      id="complaint-description"
                      rows={4}
                      required
                      placeholder="Jelaskan kronologi kendala yang kamu alami..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </FormField>

                  {formError ? (
                    <Alert variant="danger" title="Gagal Mengirim Pengaduan">
                      {formError}
                    </Alert>
                  ) : null}

                  <Button
                    type="submit"
                    disabled={createComplaintMutation.isPending}
                    className="w-full"
                  >
                    {createComplaintMutation.isPending
                      ? 'Mengirim Pengaduan...'
                      : 'Kirim Pengaduan'}
                  </Button>
                </form>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Kolom Kanan: Riwayat Komplain & Balasan Admin */}
        <div className="lg:col-span-6">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-4 sm:p-5">
              <Heading as="h2" className="text-base font-semibold text-slate-900">
                Riwayat Komplain &amp; Balasan Admin
              </Heading>

              {isComplaintsLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                </div>
              ) : isComplaintsError ? (
                <EmptyState
                  title="Gagal memuat riwayat komplain"
                  description={resolveComplaintErrorMessage(
                    complaintsError,
                    'Data komplain tidak dapat dimuat.'
                  )}
                  action={
                    <Button type="button" onClick={() => refetchComplaints()}>
                      Muat Ulang
                    </Button>
                  }
                />
              ) : complaints.length === 0 ? (
                <EmptyState
                  title="Belum ada komplain"
                  description="Pengaduan yang kamu kirim beserta balasan admin akan muncul di sini."
                />
              ) : (
                <div className="space-y-3">
                  {complaints.map((item, idx) => {
                    const orderRef =
                      item?.order?.order_code ||
                      item?.order?.order_number ||
                      (item?.order_id ? `#${item.order_id}` : '-');
                    const adminReply =
                      item?.admin_reply ||
                      item?.resolution_note ||
                      item?.reply ||
                      item?.response_note ||
                      null;

                    return (
                      <div
                        key={item?.id ?? `complaint-${idx}`}
                        className="space-y-2.5 rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <Text className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">
                            {item.subject || item.title || `Komplain #${item?.id ?? idx + 1}`}
                          </Text>
                          <div className="flex flex-wrap items-center gap-2">
                            {item.category ? <Badge>{item.category}</Badge> : null}
                            {item.status ? (
                              (() => {
                                const statusKey = String(item.status).toUpperCase();
                                const statusMeta = COMPLAINT_STATUS_META[statusKey] || {
                                  label: statusKey,
                                  variant: 'neutral',
                                };
                                return (
                                  <Badge variant={statusMeta.variant}>
                                    {statusMeta.label}
                                  </Badge>
                                );
                              })()
                            ) : null}
                          </div>
                        </div>

                        <Text className="text-xs text-slate-500">
                          Pesanan:{' '}
                          <strong className="font-semibold text-slate-700">
                            {orderRef}
                          </strong>
                        </Text>

                        <Text className="break-words text-xs leading-relaxed text-slate-700">
                          {item.description || '-'}
                        </Text>

                        {adminReply ? (
                          <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs">
                            <p className="font-semibold text-[#023E8A]">Balasan Admin:</p>
                            <p className="mt-1 whitespace-pre-line break-words text-slate-700">
                              {adminReply}
                            </p>
                          </div>
                        ) : (
                          <Text className="text-xs italic text-slate-500">
                            Belum ada balasan dari admin.
                          </Text>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}