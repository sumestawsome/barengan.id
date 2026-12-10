import React, { useEffect, useMemo, useState } from 'react';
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
  useAdminGroups,
  useAdminPlansForGroup,
  useCreateAdminGroup,
} from '@/features/admin-groups/hooks';

const GROUP_STATUS_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'OPEN', label: 'OPEN' },
  { key: 'CLOSING', label: 'CLOSING' },
  { key: 'WAITING_CREDENTIALS', label: 'WAITING_CREDENTIALS' },
  { key: 'ACTIVE', label: 'ACTIVE' },
  { key: 'EXPIRED', label: 'EXPIRED' },
  { key: 'CANCELLED', label: 'CANCELLED' },
  { key: 'FAILED', label: 'FAILED' },
];

function normalizeGroupStatus(group) {
  const raw =
    group?.status ||
    group?.group_status ||
    group?.state ||
    'OPEN';
  return String(raw).trim().toUpperCase();
}

function getSlaDeadline(group) {
  return (
    group?.sla_deadline_at ||
    group?.credentials_deadline_at ||
    group?.sla_expires_at ||
    group?.sla_ends_at ||
    group?.deadline_at ||
    null
  );
}

function getGraceDeadline(group) {
  return (
    group?.grace_ends_at ||
    group?.grace_deadline_at ||
    group?.closing_ends_at ||
    null
  );
}

function formatCountdown(targetDateStr, nowTs) {
  if (!targetDateStr) return 'Belum diatur';
  const targetTs = new Date(targetDateStr).getTime();
  if (Number.isNaN(targetTs)) return String(targetDateStr);

  const diffMs = targetTs - nowTs;
  const isOverdue = diffMs <= 0;
  const absSec = Math.floor(Math.abs(diffMs) / 1000);

  const days = Math.floor(absSec / 86400);
  const hours = Math.floor((absSec % 86400) / 3600);
  const minutes = Math.floor((absSec % 3600) / 60);
  const seconds = absSec % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}h`);
  parts.push(`${String(hours).padStart(2, '0')}j`);
  parts.push(`${String(minutes).padStart(2, '0')}m`);
  parts.push(`${String(seconds).padStart(2, '0')}d`);

  return isOverdue ? `Lewat (${parts.join(' ')})` : `Sisa ${parts.join(' ')}`;
}

export default function AdminGroupsPage() {
  const { data: groups = [], isLoading, isError, error } = useAdminGroups();
  const { data: plans = [], isLoading: isLoadingPlans } = useAdminPlansForGroup();
  const createGroupMutation = useCreateAdminGroup();

  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowTs, setNowTs] = useState(() => Date.now());

  // Modal Buat Grup Baru
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const planOptions = useMemo(() => {
    return plans.map((plan) => {
      const productName = plan?.product?.name || plan?.product_name || '';
      const label = productName ? `${productName} — ${plan.name}` : plan.name;
      return {
        value: String(plan.id),
        label,
      };
    });
  }, [plans]);

  const statusCounts = useMemo(() => {
    const counts = { ALL: groups.length };
    for (const tab of GROUP_STATUS_TABS) {
      if (tab.key !== 'ALL') counts[tab.key] = 0;
    }
    for (const grp of groups) {
      const st = normalizeGroupStatus(grp);
      if (Object.prototype.hasOwnProperty.call(counts, st)) {
        counts[st] += 1;
      }
    }
    return counts;
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((grp) => {
      const st = normalizeGroupStatus(grp);
      if (activeTab !== 'ALL' && st !== activeTab) return false;
      if (!q) return true;

      const code = String(grp?.group_code || grp?.code || grp?.id || '').toLowerCase();
      const name = String(grp?.name || grp?.title || '').toLowerCase();
      const planName = String(grp?.plan?.name || grp?.plan_name || '').toLowerCase();
      const productName = String(
        grp?.product?.name || grp?.plan?.product?.name || ''
      ).toLowerCase();

      return (
        code.includes(q) ||
        name.includes(q) ||
        planName.includes(q) ||
        productName.includes(q) ||
        st.toLowerCase().includes(q)
      );
    });
  }, [groups, activeTab, searchQuery]);

  function handleOpenCreateModal() {
    const firstPlanId = planOptions[0]?.value || '';
    setSelectedPlanId(firstPlanId);
    setCreateError('');
    setIsCreateModalOpen(true);
  }

  function handleCloseCreateModal() {
    setIsCreateModalOpen(false);
    setSelectedPlanId('');
    setCreateError('');
  }

  async function handleSubmitCreateGroup(event) {
    event.preventDefault();
    if (!selectedPlanId) {
      setCreateError('Silakan pilih Plan terlebih dahulu.');
      return;
    }
    setCreateError('');

    await createGroupMutation.mutateAsync({
      plan_id: Number(selectedPlanId),
      status: 'OPEN',
    });
    handleCloseCreateModal();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manajemen Grup Patungan
          </h1>
          <p className="text-sm text-slate-500">
            Pantau status grup, countdown SLA & grace period, serta buat grup OPEN baru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari kode grup, plan, atau produk..."
            />
          </div>
          <Button
            type="button"
            className="shadow-none"
            onClick={handleOpenCreateModal}
          >
            Buat Grup Baru
          </Button>
        </div>
      </div>

      {isError && (
        <Alert variant="danger" title="Gagal Memuat Data Grup">
          {error?.response?.data?.message ||
            error?.message ||
            'Terjadi kendala saat mengambil daftar grup.'}
        </Alert>
      )}

      {/* Tabs Filter 8 Status Grup */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {GROUP_STATUS_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Button
              key={tab.key}
              type="button"
              variant={isActive ? 'primary' : 'secondary'}
              className="shadow-none"
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="ml-1.5 rounded-full bg-black/10 px-1.5 py-0.5 text-[11px]">
                {statusCounts[tab.key] ?? 0}
              </span>
            </Button>
          );
        })}
      </div>

      <Card className="shadow-none">
        <CardBody>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Grup</th>
                  <th className="px-3 py-2.5">Plan & Akses</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Countdown SLA / Grace</th>
                  <th className="px-3 py-2.5">Slot</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Memuat daftar grup patungan...
                    </td>
                  </tr>
                ) : filteredGroups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Tidak ada grup untuk filter status ini.
                    </td>
                  </tr>
                ) : (
                  filteredGroups.map((grp) => {
                    const st = normalizeGroupStatus(grp);
                    const accessType =
                      grp?.access_type || grp?.plan?.access_type || '-';
                    const filledSlots =
                      grp?.filled_slots ?? grp?.active_slots ?? grp?.orders_count ?? 0;
                    const maxSlots =
                      grp?.max_slots ??
                      grp?.capacity ??
                      grp?.plan?.max_slots ??
                      grp?.plan?.slot_capacity ??
                      '-';

                    let timerContent = <span className="text-xs text-slate-400">-</span>;
                    if (st === 'WAITING_CREDENTIALS') {
                      const slaDeadline = getSlaDeadline(grp);
                      timerContent = (
                        <div className="text-xs">
                          <span className="font-semibold text-amber-700">
                            SLA: {formatCountdown(slaDeadline, nowTs)}
                          </span>
                        </div>
                      );
                    } else if (st === 'CLOSING') {
                      const graceDeadline = getGraceDeadline(grp);
                      timerContent = (
                        <div className="text-xs">
                          <span className="font-semibold text-blue-700">
                            Grace: {formatCountdown(graceDeadline, nowTs)}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <tr key={grp.id} className="align-top hover:bg-slate-50/80">
                        <td className="px-3 py-3">
                          <p className="font-semibold text-slate-900">
                            {grp.name || grp.group_code || `Grup #${grp.id}`}
                          </p>
                          <p className="text-xs text-slate-500">
                            ID #{grp.id}
                            {grp.group_code ? ` • ${grp.group_code}` : ''}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-800">
                            {grp.plan?.name || grp.plan_name || '-'}
                          </p>
                          <p className="text-xs text-slate-500">{accessType}</p>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <StatusBadge status={st} />
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">{timerContent}</td>

                        <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-700">
                          {filledSlots} / {maxSlots}
                        </td>

                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <Link
                            to={`/admin/groups/${grp.id}`}
                            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Kelola Grup
                          </Link>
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

      {/* Modal Buat Grup Baru (Pilih Plan -> langsung buat grup berstatus OPEN) */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        title="Buat Grup Baru (Status OPEN)"
      >
        <form onSubmit={handleSubmitCreateGroup} className="space-y-4">
          <p className="text-xs text-slate-600">
            Pilih paket langganan (`Plan`). Grup baru akan langsung dibuat dengan status{' '}
            <span className="font-semibold text-slate-900">OPEN</span>.
          </p>

          {createError && (
            <Alert variant="danger" title="Validasi Gagal">
              {createError}
            </Alert>
          )}

          <FormField label="Pilih Plan">
            {isLoadingPlans ? (
              <p className="text-xs text-slate-500">Memuat daftar plan...</p>
            ) : planOptions.length === 0 ? (
              <p className="text-xs text-rose-600">
                Belum ada data plan tersedia.
              </p>
            ) : (
              <Select
                value={selectedPlanId}
                onChange={(event) => {
                  setSelectedPlanId(event.target.value);
                  if (createError) setCreateError('');
                }}
                options={planOptions}
              />
            )}
          </FormField>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="shadow-none"
              onClick={handleCloseCreateModal}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="shadow-none"
              disabled={!selectedPlanId || createGroupMutation.isPending}
            >
              {createGroupMutation.isPending ? 'Membuat...' : 'Buat Grup OPEN'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
