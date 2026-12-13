import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Countdown from '@/components/ui/Countdown';
import DynamicSeo from '@/components/common/DynamicSeo';
import EmptyState from '@/components/ui/EmptyState';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import PasswordInput from '@/components/ui/PasswordInput';
import Skeleton from '@/components/ui/Skeleton';
import Table, {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import {
  useAdminGroupDetail,
  useSaveGroupSharedCredentials,
  useMarkGroupInviteSent,
  useActivateAdminGroup,
  useCancelAdminGroupEmergency,
} from '@/features/admin-groups/hooks';

function extractOrders(group) {
  if (Array.isArray(group?.orders)) return group.orders;
  if (Array.isArray(group?.members)) return group.members;
  if (Array.isArray(group?.participants)) return group.participants;
  return [];
}

function normalizeStatus(value, fallback = 'DRAFT') {
  const raw = value || fallback;
  return String(raw).trim().toUpperCase();
}

function isOrderPaidOrActive(order) {
  const st = normalizeStatus(order?.status || order?.order_status, 'PENDING');
  return st === 'PAID' || st === 'ACTIVE';
}

function hasSavedSharedCredentials(group) {
  const cred = group?.credential || group?.credentials || group?.shared_credentials || null;
  if (group?.has_credentials === true || group?.credentials_saved === true) {
    return true;
  }
  if (cred && typeof cred === 'object') {
    const emailVal = cred.account_email || cred.email || cred.username || '';
    const hasVersion = Number(cred.version ?? 0) > 0;
    const passVal =
      cred.password || cred.account_password || cred.has_password || '';
    return Boolean(emailVal) && (Boolean(passVal) || hasVersion);
  }
  return Boolean(group?.credential_email || group?.account_email);
}

function isOrderInviteSent(order) {
  const invStatus = normalizeStatus(
    order?.invite_status || order?.provisioning_status,
    'PENDING'
  );
  if (invStatus === 'SENT') return true;
  return Boolean(order?.invite_sent_at || order?.is_invite_sent);
}

export default function AdminGroupDetailPage() {
  const { id } = useParams();
  const { data: group = {}, isLoading, isError, error } = useAdminGroupDetail(id);

  const saveCredentialsMutation = useSaveGroupSharedCredentials(id);
  const markInviteSentMutation = useMarkGroupInviteSent(id);
  const activateGroupMutation = useActivateAdminGroup(id);
  const cancelEmergencyMutation = useCancelAdminGroupEmergency(id);

  const [emailOverride, setEmailOverride] = useState(null);
  const [notesOverride, setNotesOverride] = useState(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [profileLabelEdits, setProfileLabelEdits] = useState({});
  const [actionError, setActionError] = useState('');

  const [isActivateDialogOpen, setIsActivateDialogOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');

  const groupStatus = normalizeStatus(group?.status || group?.group_status, 'DRAFT');
  const accessType = normalizeStatus(
    group?.access_type_snapshot || group?.access_type || group?.plan?.access_type,
    ''
  );

  const orders = useMemo(() => extractOrders(group), [group]);

  const paidOrders = useMemo(() => {
    return orders.filter((ord) => isOrderPaidOrActive(ord));
  }, [orders]);

  const cred = group?.credential || group?.credentials || group?.shared_credentials || {};
  const defaultEmail =
    cred?.account_email || cred?.email || group?.credential_email || '';
  const defaultNotes = cred?.notes ?? group?.credential_notes ?? '';

  const accountEmail = emailOverride !== null ? emailOverride : defaultEmail;
  const notes = notesOverride !== null ? notesOverride : defaultNotes;

  const credentialsReady = useMemo(
    () => hasSavedSharedCredentials(group),
    [group]
  );

  const allInvitesSent = useMemo(() => {
    const targetList = paidOrders.length > 0 ? paidOrders : orders;
    if (targetList.length === 0) return false;
    return targetList.every((ord) => isOrderInviteSent(ord));
  }, [paidOrders, orders]);

  const canActivate =
    groupStatus === 'WAITING_CREDENTIALS' &&
    (accessType === 'SHARED_LOGIN'
      ? credentialsReady
      : accessType === 'INVITE'
        ? allInvitesSent
        : credentialsReady || allInvitesSent);

  const canEmergencyCancel = !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(
    groupStatus
  );

  const slaDeadline = useMemo(() => {
    const candidate =
      group?.credential_due_at || group?.sla_deadline || group?.due_at || null;
    if (!candidate) return null;
    return Number.isNaN(Date.parse(candidate)) ? null : candidate;
  }, [group]);

  const planLabel = group?.plan?.product?.name
    ? `${group.plan.product.name} — ${group?.plan?.name || ''}`
    : group?.plan?.name || group?.plan_name || '-';

  function getOrderProfileLabel(order) {
    if (Object.prototype.hasOwnProperty.call(profileLabelEdits, order.id)) {
      return profileLabelEdits[order.id];
    }
    return order?.profile_label || '';
  }

  function handleProfileLabelChange(orderId, value) {
    setProfileLabelEdits((prev) => ({
      ...prev,
      [orderId]: value,
    }));
  }

  async function handleSubmitSharedCredentials(event) {
    event.preventDefault();
    if (accessType !== 'SHARED_LOGIN') return;
    setActionError('');

    const profileLabelsMap = {};
    paidOrders.forEach((ord) => {
      const label = String(getOrderProfileLabel(ord)).trim();
      if (label) {
        profileLabelsMap[String(ord.id)] = label;
      }
    });

    const payload = {
      account_email: accountEmail.trim(),
      password: accountPassword,
      notes: notes.trim() || null,
    };
    if (Object.keys(profileLabelsMap).length > 0) {
      payload.order_profile_labels = profileLabelsMap;
    }

    try {
      await saveCredentialsMutation.mutateAsync(payload);
      setAccountPassword('');
      setEmailOverride(null);
      setNotesOverride(null);
    } catch (err) {
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal menyimpan kredensial akun bersama.'
      );
    }
  }

  async function handleMarkInviteSent(order) {
    if (!isOrderPaidOrActive(order)) return;
    setActionError('');

    try {
      await markInviteSentMutation.mutateAsync({
        orderId: order.id,
        payload: {
          invite_status: 'SENT',
        },
      });
    } catch (err) {
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal menandai undangan SENT.'
      );
    }
  }

  async function handleConfirmActivate() {
    if (!canActivate) return;
    setActionError('');

    try {
      await activateGroupMutation.mutateAsync();
      setIsActivateDialogOpen(false);
    } catch (err) {
      setIsActivateDialogOpen(false);
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal mengaktifkan grup.'
      );
    }
  }

  function handleOpenCancelModal() {
    setCancelReason('');
    setCancelError('');
    setIsCancelModalOpen(true);
  }

  function handleCloseCancelModal() {
    setIsCancelModalOpen(false);
    setCancelReason('');
    setCancelError('');
  }

  async function handleSubmitEmergencyCancel(event) {
    event.preventDefault();
    const trimmedReason = cancelReason.trim();
    if (trimmedReason.length < 5) {
      setCancelError('Alasan pembatalan darurat wajib diisi minimal 5 karakter.');
      return;
    }
    setCancelError('');
    setActionError('');

    try {
      await cancelEmergencyMutation.mutateAsync({
        reason: trimmedReason,
      });
      handleCloseCancelModal();
    } catch (err) {
      setCancelError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal membatalkan grup darurat.'
      );
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DynamicSeo
        title={`Detail Grup ${group?.code || `#${id}`} — Admin`}
        noindex
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="mb-1">
            <Link
              to="/admin/groups"
              className="text-xs font-semibold text-[#023E8A] hover:underline"
            >
              ← Kembali ke Daftar Grup
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              {group?.code || `Grup #${id}`}
            </h1>
            <Badge>{groupStatus}</Badge>
            {accessType && <Badge>{accessType}</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Plan: {planLabel} • Kapasitas:{' '}
            <span className="tabular-nums">
              {orders.length} / {group?.capacity_snapshot ?? group?.plan?.capacity ?? '-'}
            </span>
          </p>
          {groupStatus === 'WAITING_CREDENTIALS' && slaDeadline && (
            <div className="mt-1.5 flex items-center gap-2 text-xs text-amber-700">
              <span>SLA Kredensial:</span>
              <Countdown targetTime={slaDeadline} />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            className="w-full justify-center shadow-none sm:w-auto"
            disabled={!canActivate || activateGroupMutation.isPending}
            onClick={() => setIsActivateDialogOpen(true)}
          >
            {activateGroupMutation.isPending
              ? 'Mengaktifkan...'
              : 'Aktivasi Grup (Set ACTIVE)'}
          </Button>

          {canEmergencyCancel && (
            <Button
              type="button"
              variant="danger"
              className="w-full justify-center shadow-none sm:w-auto"
              disabled={cancelEmergencyMutation.isPending}
              onClick={handleOpenCancelModal}
            >
              Batalkan Grup Darurat
            </Button>
          )}
        </div>
      </div>

      {isError && (
        <Alert variant="danger" title="Gagal Memuat Detail Grup">
          {error?.response?.data?.message ||
            error?.message ||
            'Terjadi kendala saat memuat detail grup.'}
        </Alert>
      )}

      {actionError && (
        <Alert variant="danger" title="Operasi Gagal">
          {actionError}
        </Alert>
      )}

      {groupStatus === 'WAITING_CREDENTIALS' && !canActivate && (
        <Alert
          variant="warning"
          title="Tombol Aktivasi Grup Masih Terkunci"
        >
          {accessType === 'SHARED_LOGIN'
            ? 'Simpan kredensial akun bersama (account_email & password) terlebih dahulu sebelum mengaktifkan grup.'
            : accessType === 'INVITE'
              ? 'Pastikan seluruh undangan peserta (INVITE) telah ditandai SENT sebelum mengaktifkan grup.'
              : 'Lengkapi data provisioning terlebih dahulu sebelum mengaktifkan grup.'}
        </Alert>
      )}

      {accessType === 'SHARED_LOGIN' ? (
        <Card className="shadow-none">
          <CardBody>
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Provisioning Kredensial Akun Bersama (SHARED_LOGIN)
              </h2>
              <p className="text-xs text-slate-500">
                Isi email akun bersama, password (minimal 4 karakter), catatan, dan label profil peserta PAID/ACTIVE.
              </p>
            </div>

            <form onSubmit={handleSubmitSharedCredentials} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Email Akun Bersama (account_email)">
                  <Input
                    type="text"
                    value={accountEmail}
                    onChange={(event) => setEmailOverride(event.target.value)}
                    placeholder="akun.bersama@domain.com"
                    required
                  />
                </FormField>

                <FormField label="Password Akun">
                  <PasswordInput
                    value={accountPassword}
                    onChange={(event) => setAccountPassword(event.target.value)}
                    placeholder={
                      credentialsReady
                        ? 'Isi untuk menyimpan/memperbarui password (min. 4 karakter)...'
                        : 'Masukkan password akun (min. 4 karakter)...'
                    }
                    minLength={4}
                    required
                  />
                </FormField>
              </div>

              <FormField label="Catatan Tambahan (notes)">
                <Input
                  value={notes}
                  onChange={(event) => setNotesOverride(event.target.value)}
                  placeholder="Contoh: Gunakan profil sesuai nama masing-masing."
                />
              </FormField>

              {paidOrders.length > 0 && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Label Profil Peserta PAID/ACTIVE (order_profile_labels)
                  </p>
                  <div className="space-y-2">
                    {paidOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="text-xs">
                          <span className="font-semibold text-slate-800">
                            {ord?.user?.name || ord?.customer_name || `Order #${ord.id}`}
                          </span>{' '}
                          <span className="text-slate-500">
                            ({ord?.order_code || ord?.code || `#${ord.id}`})
                          </span>
                        </div>
                        <div className="w-full sm:w-64">
                          <Input
                            value={getOrderProfileLabel(ord)}
                            onChange={(event) =>
                              handleProfileLabelChange(ord.id, event.target.value)
                            }
                            maxLength={80}
                            placeholder="Contoh: Profil 1 — Budi"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-slate-500">
                  Status kredensial:{' '}
                  <strong
                    className={
                      credentialsReady ? 'text-emerald-700' : 'text-amber-700'
                    }
                  >
                    {credentialsReady
                      ? `Sudah Tersimpan${cred?.version ? ` (v${cred.version})` : ''}`
                      : 'Belum Tersimpan'}
                  </strong>
                </span>

                <Button
                  type="submit"
                  className="w-full justify-center shadow-none sm:w-auto"
                  disabled={saveCredentialsMutation.isPending}
                >
                  {saveCredentialsMutation.isPending
                    ? 'Menyimpan...'
                    : 'Simpan Kredensial'}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : (
        <Card className="shadow-none">
          <CardBody>
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Provisioning Undangan Peserta (INVITE)
              </h2>
              <p className="text-xs text-slate-500">
                Kirim undangan ke email peserta lalu tandai status undangan sebagai SENT.
              </p>
            </div>

            {orders.length === 0 ? (
              <EmptyState
                title="Belum ada peserta"
                description="Belum ada peserta dalam grup ini."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Order &amp; Peserta</TableHeader>
                    <TableHeader>Email Undangan</TableHeader>
                    <TableHeader>Status Invite</TableHeader>
                    <TableHeader className="text-right">Aksi</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orders.map((ord) => {
                    const sent = isOrderInviteSent(ord);
                    const eligible = isOrderPaidOrActive(ord);

                    return (
                      <TableRow key={ord.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-slate-900">
                              {ord?.user?.name || ord?.customer_name || `Order #${ord?.id}`}
                            </p>
                            <p className="text-xs text-slate-500">
                              {ord?.order_code || ord?.code || `Order #${ord?.id}`}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-slate-800">
                            {ord?.invite_email || ord?.user?.email || '-'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge>{sent ? 'SENT' : normalizeStatus(ord?.invite_status, 'PENDING')}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {!eligible ? (
                            <span className="text-xs text-slate-400">
                              Order belum PAID/ACTIVE
                            </span>
                          ) : (
                            <Button
                              type="button"
                              variant={sent ? 'secondary' : 'primary'}
                              className="shadow-none"
                              disabled={sent || markInviteSentMutation.isPending}
                              onClick={() => handleMarkInviteSent(ord)}
                            >
                              {sent ? 'Sudah SENT' : 'Tandai Undangan Terkirim (SENT)'}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardBody>
        </Card>
      )}

      <Card className="shadow-none">
        <CardBody>
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Daftar Seluruh Order Peserta ({orders.length})
          </h2>

          {orders.length === 0 ? (
            <EmptyState
              title="Belum ada order peserta"
              description="Belum ada order peserta di grup ini."
            />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Order</TableHeader>
                  <TableHeader>Peserta</TableHeader>
                  <TableHeader>Status Order</TableHeader>
                  <TableHeader>
                    {accessType === 'SHARED_LOGIN' ? 'Profile Label' : 'Invite Email'}
                  </TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {orders.map((ord) => (
                  <TableRow key={ord.id}>
                    <TableCell>
                      <span className="font-medium text-slate-900">
                        {ord?.order_code || ord?.code || `Order #${ord?.id}`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-slate-900">
                          {ord?.user?.name || ord?.customer_name || '-'}
                        </p>
                        {ord?.user?.email && (
                          <p className="text-xs text-slate-500">{ord.user.email}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge>
                        {normalizeStatus(ord?.status || ord?.order_status, 'PENDING')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-700">
                        {accessType === 'SHARED_LOGIN'
                          ? ord?.profile_label || '-'
                          : ord?.invite_email || ord?.user?.email || '-'}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        isOpen={isActivateDialogOpen}
        onClose={() => setIsActivateDialogOpen(false)}
        onConfirm={handleConfirmActivate}
        title="Konfirmasi Aktivasi Grup (Set ACTIVE)"
        description="Pastikan seluruh data akses sudah benar. Mengaktifkan grup akan mengubah status grup dan seluruh order peserta menjadi ACTIVE."
        confirmLabel="Ya, Aktifkan Grup"
        isLoading={activateGroupMutation.isPending}
      />

      <Modal
        isOpen={isCancelModalOpen}
        onClose={handleCloseCancelModal}
        title="Batalkan Grup Darurat"
      >
        <form onSubmit={handleSubmitEmergencyCancel} className="space-y-4">
          <Alert variant="danger" title="Peringatan Pembatalan Darurat">
            Pembatalan darurat akan membatalkan grup ini dan memicu proses pembatalan/refund otomatis sesuai aturan sistem.
          </Alert>

          {cancelError && (
            <Alert variant="danger" title="Alasan Belum Sesuai">
              {cancelError}
            </Alert>
          )}

          <FormField label="Alasan Pembatalan Darurat (Min. 5 Karakter)">
            <Input
              value={cancelReason}
              onChange={(event) => {
                setCancelReason(event.target.value);
                if (cancelError) setCancelError('');
              }}
              minLength={5}
              maxLength={255}
              placeholder="Contoh: Penyedia layanan menghentikan paket family secara mendadak."
              required
            />
          </FormField>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="shadow-none"
              onClick={handleCloseCancelModal}
              disabled={cancelEmergencyMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="shadow-none"
              disabled={cancelReason.trim().length < 5 || cancelEmergencyMutation.isPending}
            >
              {cancelEmergencyMutation.isPending
                ? 'Membatalkan...'
                : 'Konfirmasi Batal Darurat'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
