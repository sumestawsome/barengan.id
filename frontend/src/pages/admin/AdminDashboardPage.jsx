import React from 'react';
import Alert from '../../components/ui/Alert';
import Card, { CardBody } from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import { useAdminDashboardSummary } from '../../features/admin-master/hooks';

export default function AdminDashboardPage() {
  const { data: summary } = useAdminDashboardSummary();

  const summaryItems = [
    {
      id: 'active-products',
      title: 'Produk Aktif',
      value: String(
        summary?.active_products ??
          summary?.activeProducts ??
          summary?.products_count ??
          0
      ),
    },
    {
      id: 'pending-verifications',
      title: 'Menunggu Verifikasi',
      value: String(
        summary?.pending_verifications ??
          summary?.pendingVerifications ??
          summary?.verifications_count ??
          0
      ),
    },
    {
      id: 'running-groups',
      title: 'Grup Berjalan',
      value: String(
        summary?.running_groups ??
          summary?.runningGroups ??
          summary?.groups_count ??
          0
      ),
    },
    {
      id: 'open-complaints',
      title: 'Komplain Terbuka',
      value: String(
        summary?.open_complaints ??
          summary?.openComplaints ??
          summary?.complaints_count ??
          0
      ),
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

      <Alert variant="danger" title="Perhatian Prioritas">
        Periksa antrean verifikasi pembayaran, top-up saldo, serta provisioning grup yang memerlukan tindakan.
      </Alert>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {summaryItems.map((stat) => (
          <StatCard key={stat.id} title={stat.title} value={stat.value} />
        ))}
      </div>

      <Card>
        <CardBody>
          <p className="text-sm text-slate-600">
            Ringkasan antrean operasional akan ditampilkan pada panel ini.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
