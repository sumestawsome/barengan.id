import { Inbox } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Tampilan kondisi data kosong clean flat (rounded-xl).
 */
export default function EmptyState({
  icon = null,
  title = 'Belum ada data',
  description = 'Data yang Anda cari belum tersedia saat ini.',
  action = null,
  className = '',
}) {
  return (
    <div
      className={cn(
        'bg-white border border-slate-200 rounded-xl p-8 text-center flex flex-col items-center justify-center',
        className
      )}
    >
      <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-slate-100 text-slate-400 mb-3">
        {icon || <Inbox className="w-6 h-6" />}
      </span>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 mt-1 max-w-md">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
