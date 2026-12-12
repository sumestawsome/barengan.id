import React from 'react';
import Alert from '@/components/ui/Alert';
import Card, { CardBody } from '@/components/ui/Card';
import StatCard from '@/components/ui/StatCard';
import { useAdminDashboardSummary } from '@/features/admin-master/hooks';

export default function AdminDashboardPage() {
  const { data: summary } = useAdminDashboardSummary();

  const activeProductsCount = Number(summary?.active_products_count ?? 0);
  const pendingProofsCount = Number(summary?.pending_proofs_count ?? 0);
  const pendingTopupsCount = Number(summary?.pending_topups_count ?? 0);
  const activeGroupsCount = Number(summary?.active_groups_count ?? 0);
  const openComplaintsCount = Number(summary?.open_complaints_count ?? 0);
  const closingGroupsCount = Number(summary?.closing_groups_count ?? 0);
  const slaWarningGroupsCount = Number(summary?.sla_warning_groups_count ?? 0);

  const hasUrgentAlert =
    closingGroupsCount > 0 ||
    slaWarningGroupsCount > 0 ||
    pendingProofsCount > 0 ||
    pendingTopupsCount > 0 ||
    openComplaintsCount > 0;

  const summaryItems = [
    {
      id: 'active-products',
      title: 'Produk Aktif',
      value: String(activeProductsCount),
    },
    {
      id: 'pending-proofs',
      title: 'Bukti Menunggu',
      value: String(pendingProofsCount),
    },
    {
      id: 'pending-topups',
      title: 'Top-Up Menunggu',
      value: String(pendingTopupsCount),
    },
    {
      id: 'active-groups',
      title: 'Grup Aktif',
      value: String(activeGroupsCount),
    },
    {
      id: 'open-complaints',
      title: 'Komplain Terbuka',
      value: String(openComplaintsCount),
    },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard Admin</h1>
        <p className="text-sm text-slate-500">
          Pantauan ringkas operasional Barengan.id
        </p>
      </header>

      {hasUrgentAlert && (
        <Alert variant="danger" title="Perhatian Prioritas">
          Grup mendekati tutup: {closingGroupsCount} · Peringatan SLA grup: {slaWarningGroupsCount} · Bukti menunggu: {pendingProofsCount} · Top-up menunggu: {pendingTopupsCount} · Komplain terbuka: {openComplaintsCount}.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {summaryItems.map((stat) => (
          <StatCard key={stat.id} title={stat.title} value={stat.value} />
        ))}
      </div>

      <Card className="shadow-none">
        <CardBody>
          <p className="text-sm text-slate-600">
            Ringkasan antrean operasional akan ditampilkan pada panel ini.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}

