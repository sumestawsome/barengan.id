import { Link } from 'react-router-dom';
import {
  Clock,
  CreditCard,
  Layers,
  MessageSquareWarning,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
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

  const hasCriticalAlert = slaWarningGroupsCount > 0 || closingGroupsCount > 0;
  const hasPendingQueue = pendingProofsCount > 0 || pendingTopupsCount > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operasional"
        title="Dashboard Admin"
        subtitle="Pantauan ringkas antrean verifikasi, SLA grup patungan, dan komplain aktif."
      />

      {hasCriticalAlert ? (
        <Alert variant="danger" title="Perhatian Prioritas Kritis">
          Grup mendekati tutup: {closingGroupsCount} · Peringatan SLA grup: {slaWarningGroupsCount}.
          Segera tindak lanjuti aktivasi atau penyelesaian grup agar batas SLA tetap aman.
        </Alert>
      ) : null}

      {hasPendingQueue ? (
        <Alert variant="warning" title="Antrean Verifikasi Menunggu">
          Bukti pembayaran menunggu: {pendingProofsCount} · Permintaan top-up menunggu: {pendingTopupsCount}.
          Lakukan pengecekan mutasi sesuai prioritas FIFO.
        </Alert>
      ) : null}

      {openComplaintsCount > 0 ? (
        <Alert variant="info" title="Tiket Komplain Terbuka">
          Terdapat {openComplaintsCount} tiket komplain terbuka yang memerlukan respons admin.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {summaryItems.map((stat) => {
          const iconMap = {
            'active-products': <Layers className="h-5 w-5" />,
            'pending-proofs': <CreditCard className="h-5 w-5" />,
            'pending-topups': <Wallet className="h-5 w-5" />,
            'active-groups': <ShieldCheck className="h-5 w-5" />,
            'open-complaints': <MessageSquareWarning className="h-5 w-5" />,
          };

          return (
            <StatCard
              key={stat.id}
              title={stat.title}
              value={stat.value}
              icon={iconMap[stat.id] || <Clock className="h-5 w-5" />}
            />
          );
        })}
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Akses Cepat Antrean Operasional</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-slate-600">
            Pilih modul operasional untuk memproses verifikasi pembayaran, top-up dompet, provisioning grup, atau tiket komplain.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/verifications">
              <Button type="button" variant="soft" size="sm">
                Verifikasi Bayar ({pendingProofsCount})
              </Button>
            </Link>
            <Link to="/admin/topup-verifications">
              <Button type="button" variant="outline" size="sm">
                Verifikasi Top-Up ({pendingTopupsCount})
              </Button>
            </Link>
            <Link to="/admin/groups">
              <Button type="button" variant="outline" size="sm">
                Monitor Grup ({activeGroupsCount})
              </Button>
            </Link>
            <Link to="/admin/complaints">
              <Button type="button" variant="outline" size="sm">
                Komplain ({openComplaintsCount})
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}


