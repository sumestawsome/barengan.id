import { cn } from '@/lib/cn';

/**
 * Kartu metrik dashboard clean flat dengan angka tabular-nums font Sora.
 */
export default function StatCard({
  title,
  value,
  subtitle = '',
  trend = '',
  icon = null,
  className = '',
}) {
  return (
    <div className={cn('bg-white border border-slate-200 rounded-xl p-5 shadow-none', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="text-2xl font-extrabold tabular-nums font-sans text-slate-900 truncate">
            {value}
          </p>
        </div>
        {icon ? (
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#EBF3FE] text-[#023E8A] shrink-0">
            {icon}
          </span>
        ) : null}
      </div>
      {subtitle || trend ? (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">{subtitle}</span>
          {trend ? <span className="font-semibold text-[#023E8A] tabular-nums">{trend}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
