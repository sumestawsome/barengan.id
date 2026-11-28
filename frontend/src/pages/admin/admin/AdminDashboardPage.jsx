import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminUIStore } from '../../store/useAdminUIStore';

const StatCard = ({ title, value, subtitle, to, onClickAction, accent = 'slate' }) => {
  const accentStyles = {
    amber: 'border-amber-200 bg-amber-50/50 text-amber-700',
    sky: 'border-sky-200 bg-sky-50/50 text-sky-700',
    indigo: 'border-indigo-200 bg-indigo-50/50 text-indigo-700',
    rose: 'border-rose-200 bg-rose-50/50 text-rose-700',
    slate: 'border-slate-200 bg-white text-slate-700',
  };

  const cardBody = (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">{title}</p>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            accentStyles[accent] || accentStyles.slate
          }`}
        >
          Antrean
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      {subtitle && <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClickAction} className="block">
        {cardBody}
      </Link>
    );
  }

  return cardBody;
};

export default function AdminDashboardPage() {
  const setActiveVerificationTab = useAdminUIStore((s) => s.setActiveVerificationTab);
  const setGroupStatusFilter = useAdminUIStore((s) => s.setGroupStatusFilter);

  const [metrics] = useState({
    pendingPaymentsCount: 6,
    pendingTopupsCount: 4,
    groupsAwaitingCredentialsCount: 3,
    openComplaintsCount: 2,
    closing_groups_count: 2,
    sla_warning_groups_count: 1,
  });

  const hasPriorityAlert =
    metrics.closing_groups_count > 0 || metrics.sla_warning_groups_count > 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard Admin</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ringkasan antrean operasional dan peringatan prioritas grup Barengan.id.
        </p>
      </div>

      {hasPriorityAlert && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-xs"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-red-700">
                Alert Prioritas Tinggi
              </p>
              <p className="mt-1 text-sm text-red-800">
                Terdapat{' '}
                <span className="font-semibold">{metrics.closing_groups_count}</span> grup
                dalam status <span className="font-semibold">CLOSING</span> dan{' '}
                <span className="font-semibold">{metrics.sla_warning_groups_count}</span>{' '}
                grup mendekati batas <span className="font-semibold">SLA</span>.
              </p>
            </div>
            <Link
              to="/admin/grup-provisioning"
              onClick={() => setGroupStatusFilter('priority')}
              className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Tinjau Grup
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Verifikasi Pembayaran Pending"
          value={metrics.pendingPaymentsCount}
          subtitle="Menunggu konfirmasi bukti bayar"
          to="/admin/verifikasi-bayar"
          onClickAction={() => setActiveVerificationTab('payments')}
          accent="amber"
        />
        <StatCard
          title="Verifikasi Top-Up Pending"
          value={metrics.pendingTopupsCount}
          subtitle="Menunggu persetujuan saldo user"
          to="/admin/verifikasi-topup"
          onClickAction={() => setActiveVerificationTab('topups')}
          accent="sky"
        />
        <StatCard
          title="Grup Menunggu Kredensial"
          value={metrics.groupsAwaitingCredentialsCount}
          subtitle="Perlu input akun / kredensial akses"
          to="/admin/grup-provisioning"
          onClickAction={() => setGroupStatusFilter('awaiting_credentials')}
          accent="indigo"
        />
        <StatCard
          title="Komplain Terbuka"
          value={metrics.openComplaintsCount}
          subtitle="Tiket kendala yang belum ditutup"
          to="/admin/komplain"
          accent="rose"
        />
      </div>
    </div>
  );
}