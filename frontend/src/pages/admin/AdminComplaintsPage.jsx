import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Modal,
  Pagination,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Text,
  Textarea,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import apiClient from '@/lib/apiClient';

const STATUS_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'OPEN', label: 'Terbuka (OPEN)' },
  { key: 'IN_PROGRESS', label: 'Diproses' },
  { key: 'RESOLVED', label: 'Selesai' },
  { key: 'CLOSED', label: 'Ditutup' },
];

const STATUS_BADGE_VARIANTS = {
  OPEN: 'warning',
  IN_PROGRESS: 'info',
  RESOLVED: 'success',
  CLOSED: 'neutral',
};

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'OPEN (Terbuka)' },
  { value: 'IN_PROGRESS', label: 'IN_PROGRESS (Diproses)' },
  { value: 'RESOLVED', label: 'RESOLVED (Selesai)' },
  { value: 'CLOSED', label: 'CLOSED (Ditutup)' },
];

function extractComplaintsPayload(raw) {
  const data = raw?.data;
  const items = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  const metaSource = raw?.meta || data?.meta || {};
  return {
    items,
    meta: {
      current_page: Number(metaSource.current_page || 1),
      last_page: Number(metaSource.last_page || 1),
      per_page: Number(metaSource.per_page || 15),
      total: Number(metaSource.total ?? items.length),
    },
  };
}

function formatDualTimestamp(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const wita = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);

  const utc = date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  return `${wita} WITA (${utc})`;
}

async function fetchComplaints({ status, page }) {
  const params = { page };
  if (status && status !== 'ALL') {
    params.status = status;
  }

  const response = await apiClient.get('/admin/complaints', { params });
  return extractComplaintsPayload(response?.data);
}

async function submitComplaintUpdate({ id, admin_reply, status }) {
  const payload = {
    admin_reply: admin_reply ?? '',
    status,
  };

  const response = await apiClient.patch(`/admin/complaints/${id}`, payload);
  return response?.data;
}

export default function AdminComplaintsPage() {
  const queryClient = useQueryClient();

  const [activeStatus, setActiveStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [adminReply, setAdminReply] = useState('');
  const [targetStatus, setTargetStatus] = useState('RESOLVED');
  const [feedbackMessage, setFeedbackMessage] = useState(null);

  const {
    data: complaintsResult,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-complaints', activeStatus, page],
    queryFn: () => fetchComplaints({ status: activeStatus, page }),
  });

  const complaints = useMemo(
    () => complaintsResult?.items ?? [],
    [complaintsResult]
  );

  const meta = complaintsResult?.meta ?? {
    current_page: page,
    last_page: 1,
    per_page: 15,
    total: complaints.length,
  };

  const updateMutation = useMutation({
    mutationFn: submitComplaintUpdate,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-complaints'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] }),
      ]);

      setFeedbackMessage({
        type: 'success',
        text: 'Tiket komplain berhasil diperbarui dan cache dashboard telah di-refresh.',
      });
      setSelectedComplaint(null);
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Terjadi kesalahan saat menyimpan balasan komplain.';
      setFeedbackMessage({
        type: 'danger',
        text: msg,
      });
    },
  });

  const filteredComplaints = useMemo(() => {
    if (!searchQuery.trim()) return complaints;

    const q = searchQuery.toLowerCase();
    return complaints.filter((item) => {
      const ticketCode = String(
        item?.ticket_number || item?.code || item?.id || ''
      ).toLowerCase();
      const subject = String(item?.subject || item?.title || '').toLowerCase();
      const customerName = String(
        item?.user?.name || item?.customer_name || item?.user_name || ''
      ).toLowerCase();
      const message = String(
        item?.message || item?.description || ''
      ).toLowerCase();

      return (
        ticketCode.includes(q) ||
        subject.includes(q) ||
        customerName.includes(q) ||
        message.includes(q)
      );
    });
  }, [complaints, searchQuery]);

  function handleTabChange(nextStatus) {
    setActiveStatus(nextStatus);
    setPage(1);
  }

  function openDetailModal(complaint) {
    setFeedbackMessage(null);
    setSelectedComplaint(complaint);
    setAdminReply(complaint?.admin_reply || '');
    const currentStatus = String(complaint?.status || 'OPEN').toUpperCase();
    setTargetStatus(
      currentStatus === 'OPEN' || currentStatus === 'IN_PROGRESS'
        ? 'RESOLVED'
        : currentStatus
    );
  }

  function closeDetailModal() {
    if (updateMutation.isPending) return;
    setSelectedComplaint(null);
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    if (!selectedComplaint) return;

    const complaintId = selectedComplaint.id ?? selectedComplaint.uuid;
    updateMutation.mutate({
      id: complaintId,
      admin_reply: adminReply.trim(),
      status: targetStatus,
    });
  }

  function handleQuickResolve(e) {
    e.preventDefault();
    if (!selectedComplaint) return;

    const complaintId = selectedComplaint.id ?? selectedComplaint.uuid;
    updateMutation.mutate({
      id: complaintId,
      admin_reply:
        adminReply.trim() ||
        'Komplain telah ditinjau dan diselesaikan oleh admin.',
      status: 'RESOLVED',
    });
  }

  return (
    <div className="space-y-6">
      <DynamicSeo title="Manajemen Komplain Customer — Admin" noindex />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Heading as="h1" className="text-xl sm:text-2xl">
            Manajemen Tiket Komplain Customer
          </Heading>
          <Text className="mt-1 text-sm text-slate-600">
            Pantau, balas, dan selesaikan tiket komplain pelanggan. Total{' '}
            <span className="font-semibold tabular-nums">{meta.total}</span> tiket.
          </Text>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => refetch()}
        >
          Muat Ulang Data
        </Button>
      </div>

      {feedbackMessage && (
        <Alert
          variant={feedbackMessage.type === 'success' ? 'success' : 'danger'}
          title={feedbackMessage.type === 'success' ? 'Berhasil' : 'Terjadi Kesalahan'}
          onClose={() => setFeedbackMessage(null)}
        >
          {feedbackMessage.text}
        </Alert>
      )}

      <Card className="shadow-none">
        <CardBody className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              tabs={STATUS_TABS}
              activeTab={activeStatus}
              onChange={handleTabChange}
              className="space-y-0"
            />

            <div className="w-full lg:w-72">
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari di halaman ini (tiket, subjek, customer)..."
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 pt-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : isError ? (
            <EmptyState
              title="Gagal memuat tiket komplain"
              description={
                error?.response?.data?.message ||
                error?.message ||
                'Terjadi kendala saat mengambil data komplain.'
              }
              action={
                <Button type="button" onClick={() => refetch()}>
                  Coba Lagi
                </Button>
              }
            />
          ) : filteredComplaints.length === 0 ? (
            <EmptyState
              title="Tidak ada tiket komplain"
              description="Tidak ada tiket komplain yang cocok dengan filter atau pencarian saat ini."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>ID / Tiket</TableHeader>
                    <TableHeader>Customer</TableHeader>
                    <TableHeader>Subjek &amp; Ringkasan</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader>Dibuat</TableHeader>
                    <TableHeader className="text-right">Aksi</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredComplaints.map((complaint, idx) => {
                    const rowKey = complaint?.id ?? complaint?.uuid ?? idx;
                    const statusUpper = String(
                      complaint?.status || 'OPEN'
                    ).toUpperCase();
                    const badgeVariant =
                      STATUS_BADGE_VARIANTS[statusUpper] || 'neutral';

                    return (
                      <TableRow key={rowKey}>
                        <TableCell className="whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-slate-800">
                          #
                          {complaint?.ticket_number ||
                            complaint?.code ||
                            complaint?.id ||
                            idx + 1}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900">
                            {complaint?.user?.name ||
                              complaint?.customer_name ||
                              complaint?.user_name ||
                              'Customer'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {complaint?.user?.email ||
                              complaint?.customer_email ||
                              ''}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-md">
                          <div className="font-semibold text-slate-900">
                            {complaint?.subject ||
                              complaint?.title ||
                              'Tiket Komplain'}
                          </div>
                          <p className="line-clamp-2 text-xs text-slate-600">
                            {complaint?.message || complaint?.description || '-'}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={badgeVariant}>{statusUpper}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs tabular-nums text-slate-600">
                          {formatDualTimestamp(complaint?.created_at)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openDetailModal(complaint)}
                          >
                            Detail &amp; Balas
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {meta.last_page > 1 && (
                <div className="flex flex-col items-center justify-between gap-2 pt-2 sm:flex-row">
                  <Text className="text-xs text-slate-500 tabular-nums">
                    Halaman {meta.current_page} dari {meta.last_page} (Total{' '}
                    {meta.total} tiket)
                  </Text>
                  <Pagination
                    currentPage={meta.current_page}
                    totalPages={meta.last_page}
                    onPageChange={(nextPage) => setPage(nextPage)}
                  />
                </div>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={Boolean(selectedComplaint)}
        onClose={closeDetailModal}
        title={
          selectedComplaint
            ? `Tiket #${
                selectedComplaint?.ticket_number ||
                selectedComplaint?.code ||
                selectedComplaint?.id
              } — ${selectedComplaint?.subject || selectedComplaint?.title || 'Detail'}`
            : 'Detail Tiket Komplain'
        }
        size="lg"
        className="shadow-none"
      >
        {selectedComplaint ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Customer:</span>
                <div className="mt-0.5 text-sm font-medium text-slate-900">
                  {selectedComplaint?.user?.name ||
                    selectedComplaint?.customer_name ||
                    selectedComplaint?.user_name ||
                    '-'}
                </div>
              </div>
              <div>
                <span className="font-semibold text-slate-500">
                  Status Saat Ini:
                </span>
                <div className="mt-1">
                  <Badge
                    variant={
                      STATUS_BADGE_VARIANTS[
                        String(selectedComplaint?.status || 'OPEN').toUpperCase()
                      ] || 'neutral'
                    }
                  >
                    {String(selectedComplaint?.status || 'OPEN').toUpperCase()}
                  </Badge>
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-slate-500">
                  Waktu Dibuat:
                </span>
                <div className="mt-0.5 tabular-nums text-slate-700">
                  {formatDualTimestamp(selectedComplaint?.created_at)}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pesan Komplain Customer
              </p>
              <div className="mt-1.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm text-slate-800">
                {selectedComplaint?.message ||
                  selectedComplaint?.description ||
                  'Tidak ada isi pesan.'}
              </div>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <FormField label="Balasan Admin (admin_reply)" htmlFor="admin_reply">
                <Textarea
                  id="admin_reply"
                  name="admin_reply"
                  rows={4}
                  value={adminReply}
                  onChange={(e) => setAdminReply(e.target.value)}
                  placeholder="Tuliskan tanggapan atau tindak lanjut untuk customer..."
                />
              </FormField>

              <FormField label="Ubah Status Tiket" htmlFor="complaint_status">
                <Select
                  id="complaint_status"
                  value={targetStatus}
                  options={STATUS_OPTIONS}
                  onChange={(e) => setTargetStatus(e.target.value)}
                />
              </FormField>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeDetailModal}
                  disabled={updateMutation.isPending}
                >
                  Batal
                </Button>

                <Button
                  type="button"
                  variant="success"
                  onClick={handleQuickResolve}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Menyimpan...' : 'Ubah ke RESOLVED'}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending
                    ? 'Menyimpan...'
                    : 'Simpan Balasan & Status'}
                </Button>
              </div>
            </form>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
