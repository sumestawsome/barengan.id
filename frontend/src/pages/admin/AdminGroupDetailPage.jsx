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
import Table from '@/components/ui/Table';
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
  const creds = group?.credentials || group?.shared_credentials || null;
  if (group?.has_credentials === true || group?.credentials_saved === true) {
    return true;
  }
  if (creds && typeof creds === 'object') {
    const emailVal = creds.email || creds.account_email || creds.username || '';
    const passVal =
      creds.password || creds.account_password || creds.has_password || '';
    return Boolean(emailVal) && Boolean(passVal);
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
    group?.access_type || group?.plan?.access_type,
    'SHARED_LOGIN'
  );

  const orders = useMemo(() => extractOrders(group), [group]);

  const paidOrders = useMemo(() => {
    return orders.filter((ord) => isOrderPaidOrActive(ord));
  }, [orders]);

  const creds = group?.credentials || group?.shared_credentials || {};
  const defaultEmail =
    creds?.email || creds?.account_email || group?.credential_email || '';
  const defaultNotes = creds?.notes || group?.credential_notes || '';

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
    (accessType === 'SHARED_LOGIN' ? credentialsReady : allInvitesSent);

  const canEmergencyCancel = !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(
    groupStatus
  );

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

    const profilesPayload = paidOrders.map((ord) => ({
      order_id: ord.id,
      profile_label: String(getOrderProfileLabel(ord)).trim(),
    }));

    try {
      await saveCredentialsMutation.mutateAsync({
        email: accountEmail.trim(),
        password: accountPassword,
        notes: notes.trim(),
        profiles: profilesPayload,
      });
      setAccountPassword('');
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
          invite_email: order.invite_email || order.user?.email || '',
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
    if (!trimmedReason) {
      setCancelError('Alasan pembatalan darurat wajib diisi.');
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

  const inviteColumns = [
    {
      key: 'participant',
      label: 'Order & Peserta',
      render: (ord) => (
        <div>
          <p className="font-medium text-slate-900">
            {ord?.user?.name || ord?.customer_name || `Order #${ord?.id}`}
          </p>
          <p className="text-xs text-slate-500">
            {ord?.code || `Order #${ord?.id}`}
          </p>
        </div>
      ),
    },
    {
      key: 'invite_email',
      label: 'Email Undangan',
      render: (ord) => (
        <span className="text-xs text-slate-800">
          {ord?.invite_email || ord?.user?.email || '-'}
        </span>
      ),
    },
    {
      key: 'invite_status',
      label: 'Status Invite',
      render: (ord) => {
        const sent = isOrderInviteSent(ord);
        return <Badge>{sent ? 'SENT' : 'PENDING'}</Badge>;
      },
    },
    {
      key: 'action',
      label: 'Aksi',
      render: (ord) => {
        const sent = isOrderInviteSent(ord);
        const eligible = isOrderPaidOrActive(ord);

        if (!eligible) {
          return (
            <div className="text-right">
              <span className="text-xs text-slate-400">
                Order belum PAID/ACTIVE
              </span>
            </div>
          );
        }

        return (
          <div className="text-right">
            <Button
              type="button"
              variant={sent ? 'secondary' : 'primary'}
              className="shadow-none"
              disabled={sent || markInviteSentMutation.isPending}
              onClick={() => handleMarkInviteSent(ord)}
            >
              {sent ? 'Sudah SENT' : 'Tandai Undangan Terkirim (SENT)'}
            </Button>
          </div>
        );
      },
    },
  ];

  const orderColumns = [
    {
      key: 'order',
      label: 'Order',
      render: (ord) => (
        <span className="font-medium text-slate-900">
          {ord?.code || `Order #${ord?.id}`}
        </span>
      ),
    },
    {
      key: 'participant',
      label: 'Peserta',
      render: (ord) => (
        <div>
          <p className="text-slate-900">
            {ord?.user?.name || ord?.customer_name || '-'}
          </p>
          {ord?.user?.email && (
            <p className="text-xs text-slate-500">{ord.user.email}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status Order',
      render: (ord) => (
        <Badge>{normalizeStatus(ord?.status || ord?.order_status, 'PENDING')}</Badge>
      ),
    },
    {
      key: 'access_info',
      label: accessType === 'SHARED_LOGIN' ? 'Profile Label' : 'Invite Email',
      render: (ord) => (
        <span className="text-xs text-slate-700">
          {accessType === 'SHARED_LOGIN'
            ? ord?.profile_label || '-'
            : ord?.invite_email || ord?.user?.email || '-'}
        </span>
      ),
    },
  ];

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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-1">
            <Link
              to="/admin/groups"
              className="text-xs font-semibold text-[#023E8A] hover:underline"
            >
              ← Kembali ke Daftar Grup
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {group?.code || `Grup #${id}`}
            </h1>
            <Badge>{groupStatus}</Badge>
            <Badge>{accessType}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Plan: {group?.plan?.name || group?.plan_name || '-'} • Kapasitas:{' '}
            <span className="tabular-nums">
              {orders.length} / {group?.capacity_snapshot ?? group?.plan?.capacity ?? '-'}
            </span>
          </p>
          {groupStatus === 'WAITING_CREDENTIALS' && group?.credential_due_at && (
            <div className="mt-1 text-xs text-amber-700 tabular-nums">
              SLA Kredensial:{' '}
              <Countdown targetDate={group.credential_due_at} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            className="shadow-none"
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
              className="shadow-none"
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
            ? 'Simpan kredensial akun bersama (email & password) terlebih dahulu sebelum mengaktifkan grup.'
            : 'Pastikan seluruh undangan peserta (INVITE) telah ditandai SENT sebelum mengaktifkan grup.'}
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
                Isi email akun, password baru, catatan, dan label profil untuk peserta berstatus PAID.
              </p>
            </div>

            <form onSubmit={handleSubmitSharedCredentials} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Email Akun Bersama">
                  <Input
                    type="email"
                    value={accountEmail}
                    onChange={(event) => setEmailOverride(event.target.value)}
                    placeholder="akun.bersama@domain.com"
                    required
                  />
                </FormField>

                <FormField label="Password Baru">
                  <PasswordInput
                    value={accountPassword}
                    onChange={(event) => setAccountPassword(event.target.value)}
                    placeholder={
                      credentialsReady
                        ? 'Isi untuk memperbarui password...'
                        : 'Masukkan password akun...'
                    }
                    required={!credentialsReady}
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
                    Label Profil Peserta PAID (profile_label)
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
                            ({ord?.code || `#${ord.id}`})
                          </span>
                        </div>
                        <div className="w-full sm:w-64">
                          <Input
                            value={getOrderProfileLabel(ord)}
                            onChange={(event) =>
                              handleProfileLabelChange(ord.id, event.target.value)
                            }
                            placeholder="Contoh: Profil 1 — Budi"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500">
                  Status kredensial:{' '}
                  <strong
                    className={
                      credentialsReady ? 'text-emerald-700' : 'text-amber-700'
                    }
                  >
                    {credentialsReady ? 'Sudah Tersimpan' : 'Belum Tersimpan'}
                  </strong>
                </span>

                <Button
                  type="submit"
                  className="shadow-none"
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
                Kirim undangan ke email peserta lalu tandai sebagai SENT.
              </p>
            </div>

            {orders.length === 0 ? (
              <EmptyState
                title="Belum ada peserta"
                description="Belum ada peserta dalam grup ini."
              />
            ) : (
              <Table
                columns={inviteColumns}
                data={orders}
                rowKey={(ord) => ord.id}
              />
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
            <Table
              columns={orderColumns}
              data={orders}
              rowKey={(ord) => ord.id}
            />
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
        title="Batalkan Grup Darurat (Auto-Refund)"
      >
        <form onSubmit={handleSubmitEmergencyCancel} className="space-y-4">
          <Alert variant="danger" title="Peringatan Pembatalan Darurat">
            Pembatalan darurat akan membatalkan grup ini dan memicu proses auto-refund untuk seluruh peserta PAID.
          </Alert>

          {cancelError && (
            <Alert variant="danger" title="Alasan Wajib Diisi">
              {cancelError}
            </Alert>
          )}

          <FormField label="Alasan Pembatalan Darurat (Wajib)">
            <Input
              value={cancelReason}
              onChange={(event) => {
                setCancelReason(event.target.value);
                if (cancelError) setCancelError('');
              }}
              placeholder="Contoh: Penyedia layanan menghentikan paket family secara mendadak."
              required
            />
          </FormField>

          <div className="flex justify-end gap-2">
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
              disabled={!cancelReason.trim() || cancelEmergencyMutation.isPending}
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
