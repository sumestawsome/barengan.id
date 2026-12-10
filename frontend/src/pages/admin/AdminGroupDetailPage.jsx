import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import StatusBadge from '@/components/ui/StatusBadge';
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

function normalizeStatus(value, fallback = 'OPEN') {
  const raw = value || fallback;
  return String(raw).trim().toUpperCase();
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

  // State form SHARED_LOGIN
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [profileLabels, setProfileLabels] = useState({});

  // State ConfirmDialog Aktivasi & Modal Batal Darurat
  const [isActivateDialogOpen, setIsActivateDialogOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');

  const groupStatus = normalizeStatus(
    group?.status || group?.group_status || group?.state,
    'OPEN'
  );
  const accessType = normalizeStatus(
    group?.access_type || group?.plan?.access_type,
    'SHARED_LOGIN'
  );

  const orders = useMemo(() => extractOrders(group), [group]);

  const paidOrders = useMemo(() => {
    return orders.filter((ord) => {
      const st = normalizeStatus(ord?.status || ord?.order_status, 'PENDING');
      return st === 'PAID' || st === 'ACTIVE' || st === 'PROVISIONING';
    });
  }, [orders]);

  useEffect(() => {
    if (!group || !group.id) return;
    const creds = group?.credentials || group?.shared_credentials || {};
    setAccountEmail(
      creds?.email || creds?.account_email || group?.credential_email || ''
    );
    setNotes(creds?.notes || group?.credential_notes || '');

    const initialLabels = {};
    for (const ord of orders) {
      initialLabels[ord.id] = ord?.profile_label || '';
    }
    setProfileLabels(initialLabels);
  }, [group, orders]);

  const credentialsReady = useMemo(
    () => hasSavedSharedCredentials(group),
    [group]
  );

  const allInvitesSent = useMemo(() => {
    const targetList = paidOrders.length > 0 ? paidOrders : orders;
    if (targetList.length === 0) return false;
    return targetList.every((ord) => isOrderInviteSent(ord));
  }, [paidOrders, orders]);

  // Invariant: tombol Aktivasi wajib disabled sampai data akses lengkap
  const canActivate =
    groupStatus === 'WAITING_CREDENTIALS' &&
    (accessType === 'SHARED_LOGIN' ? credentialsReady : allInvitesSent);

  const canEmergencyCancel = !['CANCELLED', 'EXPIRED', 'FAILED'].includes(
    groupStatus
  );

  function handleProfileLabelChange(orderId, value) {
    setProfileLabels((prev) => ({
      ...prev,
      [orderId]: value,
    }));
  }

  async function handleSubmitSharedCredentials(event) {
    event.preventDefault();
    if (accessType !== 'SHARED_LOGIN') return;

    const profilesPayload = paidOrders.map((ord) => ({
      order_id: ord.id,
      profile_label: String(profileLabels[ord.id] || '').trim(),
    }));

    await saveCredentialsMutation.mutateAsync({
      email: accountEmail.trim(),
      password: accountPassword,
      notes: notes.trim(),
      profiles: profilesPayload,
    });
    setAccountPassword('');
  }

  async function handleMarkInviteSent(order) {
    await markInviteSentMutation.mutateAsync({
      orderId: order.id,
      payload: {
        invite_email: order.invite_email || order.user?.email || '',
      },
    });
  }

  async function handleConfirmActivate() {
    if (!canActivate) return;
    await activateGroupMutation.mutateAsync();
    setIsActivateDialogOpen(false);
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

    await cancelEmergencyMutation.mutateAsync({
      reason: trimmedReason,
    });
    handleCloseCancelModal();
  }

  if (isLoading) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        Memuat detail grup patungan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Aksi Utama */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Link
              to="/admin/groups"
              className="text-xs font-semibold text-[#023E8A] hover:underline"
            >
              ← Kembali ke Daftar Grup
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {group.name || group.group_code || `Detail Grup #${id}`}
            </h1>
            <StatusBadge status={groupStatus} />
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {accessType}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Plan: {group.plan?.name || group.plan_name || '-'} • Total Peserta:{' '}
            {orders.length}
          </p>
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

      {/* Info Status Kunci Aktivasi */}
      {groupStatus === 'WAITING_CREDENTIALS' && !canActivate && (
        <Alert
          variant="warning"
          title="Tombol Aktivasi Grup Masih Terkunci"
        >
          {accessType === 'SHARED_LOGIN'
            ? 'Simpan data kredensial akun bersama (email & password) terlebih dahulu sebelum mengaktifkan grup.'
            : 'Pastikan seluruh undangan peserta (INVITE) telah ditandai SENT sebelum mengaktifkan grup.'}
        </Alert>
      )}

      {/* Panel Provisioning Dinamis Berdasarkan access_type */}
      {accessType === 'SHARED_LOGIN' ? (
        <Card className="shadow-none">
          <CardBody>
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Provisioning Kredensial Akun Bersama (SHARED_LOGIN)
              </h2>
              <p className="text-xs text-slate-500">
                Masukkan email akun, password baru, catatan akses, dan label profil untuk setiap peserta berstatus PAID.
              </p>
            </div>

            <form onSubmit={handleSubmitSharedCredentials} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Email Akun Bersama">
                  <Input
                    type="email"
                    value={accountEmail}
                    onChange={(event) => setAccountEmail(event.target.value)}
                    placeholder="akun.bersama@domain.com"
                    required
                  />
                </FormField>

                <FormField label="Password Baru">
                  <Input
                    type="password"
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
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Contoh: Gunakan profil sesuai nama masing-masing, jangan ubah PIN."
                />
              </FormField>

              {paidOrders.length > 0 && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Label Profil Peserta PAID (`profile_label`)
                  </p>
                  <div className="space-y-2">
                    {paidOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="text-xs">
                          <span className="font-semibold text-slate-800">
                            {ord.user?.name || ord.customer_name || `Order #${ord.id}`}
                          </span>{' '}
                          <span className="text-slate-500">
                            ({ord.order_code || `#${ord.id}`})
                          </span>
                        </div>
                        <div className="w-full sm:w-64">
                          <Input
                            value={profileLabels[ord.id] ?? ''}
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
                Kirim undangan ke masing-masing `invite_email` peserta lalu tandai sebagai SENT.
              </p>
            </div>

            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada peserta dalam grup ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Order & Peserta</th>
                      <th className="px-3 py-2">Email Undangan (`invite_email`)</th>
                      <th className="px-3 py-2">Status Invite</th>
                      <th className="px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => {
                      const sent = isOrderInviteSent(ord);
                      const inviteEmail =
                        ord.invite_email || ord.user?.email || '-';

                      return (
                        <tr key={ord.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">
                              {ord.user?.name || ord.customer_name || `Order #${ord.id}`}
                            </p>
                            <p className="text-xs text-slate-500">
                              {ord.order_code || `Order #${ord.id}`}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-800">
                            {inviteEmail}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge status={sent ? 'SENT' : 'PENDING'} />
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              type="button"
                              variant={sent ? 'secondary' : 'primary'}
                              className="shadow-none"
                              disabled={sent || markInviteSentMutation.isPending}
                              onClick={() => handleMarkInviteSent(ord)}
                            >
                              {sent
                                ? 'Sudah SENT'
                                : 'Tandai Undangan Terkirim (SENT)'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Daftar Seluruh Order Peserta */}
      <Card className="shadow-none">
        <CardBody>
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Daftar Seluruh Order Peserta ({orders.length})
          </h2>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Order</th>
                  <th className="px-3 py-2.5">Peserta</th>
                  <th className="px-3 py-2.5">Status Order</th>
                  <th className="px-3 py-2.5">
                    {accessType === 'SHARED_LOGIN' ? 'Profile Label' : 'Invite Email'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                      Belum ada order peserta di grup ini.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => {
                    const ordStatus = normalizeStatus(
                      ord?.status || ord?.order_status,
                      'PENDING'
                    );
                    return (
                      <tr key={ord.id}>
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {ord.order_code || `Order #${ord.id}`}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-slate-900">
                            {ord.user?.name || ord.customer_name || '-'}
                          </p>
                          {ord.user?.email && (
                            <p className="text-xs text-slate-500">{ord.user.email}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={ordStatus} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">
                          {accessType === 'SHARED_LOGIN'
                            ? ord.profile_label || '-'
                            : ord.invite_email || ord.user?.email || '-'}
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

      {/* ConfirmDialog Aktivasi Grup */}
      <ConfirmDialog
        isOpen={isActivateDialogOpen}
        onClose={() => setIsActivateDialogOpen(false)}
        onConfirm={handleConfirmActivate}
        title="Konfirmasi Aktivasi Grup (Set ACTIVE)"
        message="Pastikan seluruh data akses sudah benar. Mengaktifkan grup akan mengubah status grup dan seluruh order peserta menjadi ACTIVE."
        confirmLabel="Ya, Aktifkan Grup"
        isLoading={activateGroupMutation.isPending}
      />

      {/* Modal Pembatalan Grup Darurat (Input Alasan Wajib) */}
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
