import { cn } from '@/lib/cn';

const GROUP_STATUS_MAP = {
  DRAFT: { label: 'Draf', classes: 'bg-slate-100 text-slate-600' },
  OPEN: { label: 'Terbuka', classes: 'bg-emerald-50 text-emerald-700' },
  CLOSING: { label: 'Hampir Penuh', classes: 'bg-amber-50 text-amber-700' },
  WAITING_CREDENTIALS: { label: 'Menunggu Akun', classes: 'bg-indigo-50 text-indigo-700' },
  ACTIVE: { label: 'Aktif', classes: 'bg-[#EBF3FE] text-[#023E8A]' },
  COMPLETED: { label: 'Selesai', classes: 'bg-slate-100 text-slate-800' },
  EXPIRED: { label: 'Kedaluwarsa', classes: 'bg-orange-50 text-orange-700' },
  CANCELLED: { label: 'Dibatalkan', classes: 'bg-red-50 text-red-700' },
};

const ORDER_STATUS_MAP = {
  AWAITING_PAYMENT: { label: 'Menunggu Pembayaran', classes: 'bg-amber-50 text-amber-700' },
  PENDING_VERIFICATION: { label: 'Verifikasi Admin', classes: 'bg-sky-50 text-sky-700' },
  REVISION_REQUIRED: { label: 'Perlu Revisi Bukti', classes: 'bg-orange-50 text-orange-700' },
  PAID: { label: 'Sudah Dibayar', classes: 'bg-teal-50 text-teal-700' },
  ACTIVE: { label: 'Aktif', classes: 'bg-emerald-50 text-emerald-700' },
  COMPLETED: { label: 'Selesai', classes: 'bg-slate-100 text-slate-800' },
  CANCELLED: { label: 'Dibatalkan', classes: 'bg-red-50 text-red-700' },
  REFUNDED: { label: 'Dana Dikembalikan', classes: 'bg-purple-50 text-purple-700' },
};

/**
 * Pill badge khusus untuk memetakan 8 status Grup dan 8 status Order dalam Bahasa Indonesia.
 */
export default function StatusBadge({ status, type = 'group', className = '' }) {
  const map = type === 'order' ? ORDER_STATUS_MAP : GROUP_STATUS_MAP;
  const normalized = String(status || '').trim().toUpperCase();
  const entry = map[normalized] || {
    label: status || 'Tidak Diketahui',
    classes: 'bg-slate-100 text-slate-700',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold font-sans',
        entry.classes,
        className
      )}
    >
      {entry.label}
    </span>
  );
}
