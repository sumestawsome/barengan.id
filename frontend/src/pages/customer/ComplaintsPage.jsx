import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { MessageSquareWarning } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  EmptyState,
  FileUpload,
  FormField,
  Heading,
  Input,
  Select,
  Skeleton,
  StatusBadge,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

const ELIGIBLE_ORDER_STATUSES = ['ACTIVE', 'COMPLETED'];

const COMPLAINT_CATEGORIES = [
  { value: 'PASSWORD_CHANGED', label: 'Password Akun Berubah / Tidak Bisa Login' },
  { value: 'INVITE_NOT_RECEIVED', label: 'Undangan (Invite) Belum Masuk' },
  { value: 'ACCESS_REVOKED', label: 'Akses Terputus Sebelum Masa Aktif Habis' },
  { value: 'OTHER', label: 'Kendala Lainnya' },
];

async function fetchEligibleOrders() {
  const response = await apiClient.get('/orders');
  const raw = response?.data?.data ?? response?.data ?? [];
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  return list.filter((order) => ELIGIBLE_ORDER_STATUSES.includes(order?.status));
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
  const [attachment, setAttachment] = useState(null);
  const [formError, setFormError] = useState('');

  const { data: eligibleOrders = [], isLoading: isOrdersLoading } = useQuery({
    queryKey: ['orders', 'complaint-eligible'],
    queryFn: fetchEligibleOrders,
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
      const formData = new FormData();
      formData.append('order_id', activeOrderSelection);
      formData.append('category', category);
      formData.append('subject', subject.trim());
      formData.append('description', description.trim());
      if (attachment) {
        formData.append('attachment', attachment);
      }

      const response = await apiClient.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response?.data?.data ?? response?.data;
    },
    onSuccess: async () => {
      setSubject('');
      setDescription('');
      setAttachment(null);
      setFormError('');
      toast.success('Pengaduan berhasil dikirim. Tim admin akan meninjau laporanmu.');
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refetchComplaints();
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengirimkan pengaduan.';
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
        <Heading level={1} className="text-2xl font-bold text-slate-900">
          Komplain &amp; Bantuan Pesanan
        </Heading>
        <Text className="text-sm text-slate-600">
          Laporkan kendala akses untuk pesanan berstatus ACTIVE atau COMPLETED dan pantau
          balasan admin.
        </Text>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Form Pengaduan */}
        <div className="lg:col-span-6">
          <Card className="border border-slate-200 shadow-none">
            <CardBody className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <MessageSquareWarning className="h-4 w-4 text-[#023E8A]" />
                <Heading level={2} className="text-base font-semibold text-slate-900">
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
                  <FormField label="Pilih Pesanan (ACTIVE / COMPLETED)" htmlFor="complaint-order">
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
                    <textarea
                      id="complaint-description"
                      rows={4}
                      required
                      placeholder="Jelaskan kronologi kendala yang kamu alami..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#023E8A] focus:outline-none"
                    />
                  </FormField>

                  <FormField label="Lampiran Bukti (Opsional)" htmlFor="complaint-attachment">
                    <FileUpload
                      file={attachment}
                      onChange={setAttachment}
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      maxSizeLabel="Maksimal 2 MB (JPG, PNG, WEBP, PDF)"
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
            <CardBody className="space-y-4 p-5">
              <Heading level={2} className="text-base font-semibold text-slate-900">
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
                  description={
                    complaintsError?.response?.data?.message ||
                    complaintsError?.message ||
                    'Data komplain tidak dapat dimuat.'
                  }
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
                  {complaints.map((item) => {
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
                        key={item.id}
                        className="space-y-2.5 rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Text className="text-sm font-semibold text-slate-900">
                            {item.subject || item.title || `Komplain #${item.id}`}
                          </Text>
                          {item.status ? <StatusBadge status={item.status} /> : null}
                        </div>

                        <Text className="text-xs text-slate-500">
                          Pesanan: <strong className="font-semibold text-slate-700">{orderRef}</strong>
                        </Text>

                        <Text className="text-xs leading-relaxed text-slate-700">
                          {item.description || '-'}
                        </Text>

                        {adminReply ? (
                          <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs">
                            <p className="font-semibold text-[#023E8A]">Balasan Admin:</p>
                            <p className="mt-1 whitespace-pre-line text-slate-700">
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