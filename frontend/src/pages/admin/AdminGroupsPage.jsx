import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import Countdown from '@/components/ui/Countdown';
import DynamicSeo from '@/components/common/DynamicSeo';
import EmptyState from '@/components/ui/EmptyState';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Pagination from '@/components/ui/Pagination';
import Select from '@/components/ui/Select';
import Skeleton from '@/components/ui/Skeleton';
import Table from '@/components/ui/Table';
import Tabs from '@/components/ui/Tabs';
import {
  useAdminGroups,
  useAdminPlansForGroup,
  useCreateAdminGroup,
} from '@/features/admin-groups/hooks';

const GROUP_STATUS_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'DRAFT', label: 'DRAFT' },
  { key: 'OPEN', label: 'OPEN' },
  { key: 'CLOSING', label: 'CLOSING' },
  { key: 'WAITING_CREDENTIALS', label: 'WAITING_CREDENTIALS' },
  { key: 'ACTIVE', label: 'ACTIVE' },
  { key: 'COMPLETED', label: 'COMPLETED' },
  { key: 'EXPIRED', label: 'EXPIRED' },
  { key: 'CANCELLED', label: 'CANCELLED' },
];

const PAGE_SIZE = 10;

function normalizeGroupStatus(group) {
  const raw = group?.status || group?.group_status || 'DRAFT';
  return String(raw).trim().toUpperCase();
}

function getGroupSlaDeadline(group) {
  return group?.credential_due_at || group?.sla_deadline || group?.due_at || null;
}

function getGroupCapacity(group) {
  return (
    group?.capacity_snapshot ??
    group?.plan?.capacity ??
    group?.capacity ??
    '-'
  );
}

export default function AdminGroupsPage() {
  const { data: groups = [], isLoading, isError, error } = useAdminGroups();
  const { data: plans = [], isLoading: isLoadingPlans } = useAdminPlansForGroup();
  const createGroupMutation = useCreateAdminGroup();

  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [createError, setCreateError] = useState('');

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

  const effectivePlanId = selectedPlanId || planOptions[0]?.value || '';

  const statusCounts = useMemo(() => {
    const counts = { ALL: groups.length };
    GROUP_STATUS_TABS.forEach((tab) => {
      if (tab.key !== 'ALL') counts[tab.key] = 0;
    });
    groups.forEach((grp) => {
      const st = normalizeGroupStatus(grp);
      if (Object.prototype.hasOwnProperty.call(counts, st)) {
        counts[st] += 1;
      }
    });
    return counts;
  }, [groups]);

  const tabItems = useMemo(() => {
    return GROUP_STATUS_TABS.map((tab) => ({
      value: tab.key,
      label: `${tab.label} (${statusCounts[tab.key] ?? 0})`,
    }));
  }, [statusCounts]);

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return groups.filter((grp) => {
      const st = normalizeGroupStatus(grp);
      if (activeTab !== 'ALL' && st !== activeTab) return false;
      if (!query) return true;

      const code = String(grp?.code || grp?.id || '').toLowerCase();
      const name = String(grp?.name || '').toLowerCase();
      const planName = String(grp?.plan?.name || grp?.plan_name || '').toLowerCase();

      return (
        code.includes(query) ||
        name.includes(query) ||
        planName.includes(query) ||
        st.toLowerCase().includes(query)
      );
    });
  }, [groups, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedGroups = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredGroups.slice(start, start + PAGE_SIZE);
  }, [filteredGroups, safePage]);

  function handleTabChange(nextTab) {
    setActiveTab(nextTab);
    setCurrentPage(1);
  }

  function handleSearchChange(event) {
    setSearchQuery(event.target.value);
    setCurrentPage(1);
  }

  function handleOpenCreateModal() {
    setSelectedPlanId(planOptions[0]?.value || '');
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
    if (!effectivePlanId) {
      setCreateError('Silakan pilih Plan terlebih dahulu.');
      return;
    }
    setCreateError('');

    try {
      await createGroupMutation.mutateAsync({
        plan_id: Number(effectivePlanId),
        status: 'OPEN',
      });
      handleCloseCreateModal();
    } catch (err) {
      setCreateError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal membuat grup baru.'
      );
    }
  }

  const columns = [
    {
      key: 'code',
      label: 'Kode Grup',
      render: (grp) => (
        <div>
          <p className="font-semibold text-slate-900">
            {grp?.code || `GRP-${grp?.id}`}
          </p>
          {grp?.name && <p className="text-xs text-slate-500">{grp.name}</p>}
        </div>
      ),
    },
    {
      key: 'plan',
      label: 'Plan & Akses',
      render: (grp) => (
        <div>
          <p className="font-medium text-slate-800">
            {grp?.plan?.name || grp?.plan_name || '-'}
          </p>
          <p className="text-xs text-slate-500">
            {grp?.access_type || grp?.plan?.access_type || '-'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (grp) => <Badge>{normalizeGroupStatus(grp)}</Badge>,
    },
    {
      key: 'credential_due_at',
      label: 'SLA Kredensial',
      render: (grp) => {
        const st = normalizeGroupStatus(grp);
        if (st !== 'WAITING_CREDENTIALS') {
          return <span className="text-xs text-slate-400">-</span>;
        }
        return (
          <span className="tabular-nums text-xs">
            <Countdown
              targetDate={getGroupSlaDeadline(grp)}
              fallback="Belum diatur"
            />
          </span>
        );
      },
    },
    {
      key: 'capacity_snapshot',
      label: 'Kapasitas',
      render: (grp) => {
        const filled = grp?.filled_slots ?? grp?.orders_count ?? 0;
        const capacity = getGroupCapacity(grp);
        return (
          <span className="tabular-nums text-xs font-medium text-slate-700">
            {filled} / {capacity}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Aksi',
      render: (grp) => (
        <div className="text-right">
          <Link
            to={`/admin/groups/${grp.id}`}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Kelola Grup
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <DynamicSeo title="Manajemen Grup Patungan — Admin" noindex />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manajemen Grup Patungan
          </h1>
          <p className="text-sm text-slate-500">
            Kelola status grup, SLA kredensial, kapasitas, serta pembuatan grup baru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Input
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Cari kode grup atau plan..."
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

      <Tabs
        items={tabItems}
        value={activeTab}
        onChange={handleTabChange}
      />

      <Card className="shadow-none">
        <CardBody>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              title="Tidak ada grup ditemukan"
              description="Coba ubah filter status atau kata kunci pencarian."
            />
          ) : (
            <div className="space-y-4">
              <Table
                columns={columns}
                data={paginatedGroups}
                rowKey={(grp) => grp.id}
              />
              {totalPages > 1 && (
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        title="Buat Grup Baru (Status OPEN)"
      >
        <form onSubmit={handleSubmitCreateGroup} className="space-y-4">
          <p className="text-xs text-slate-600">
            Pilih Plan. Grup baru akan langsung dibuat dengan status{' '}
            <span className="font-semibold text-slate-900">OPEN</span>.
          </p>

          {createError && (
            <Alert variant="danger" title="Validasi Gagal">
              {createError}
            </Alert>
          )}

          <FormField label="Pilih Plan">
            {isLoadingPlans ? (
              <Skeleton className="h-10 w-full" />
            ) : planOptions.length === 0 ? (
              <p className="text-xs text-rose-600">
                Belum ada data plan tersedia.
              </p>
            ) : (
              <Select
                value={effectivePlanId}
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
              disabled={!effectivePlanId || createGroupMutation.isPending}
            >
              {createGroupMutation.isPending ? 'Membuat...' : 'Buat Grup OPEN'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
