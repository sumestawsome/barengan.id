import { cn } from '@/lib/cn';

/**
 * Indikator progres kuota grup berbentuk pill (rounded-full) dengan angka tabular-nums.
 */
export default function ProgressBar({
  value = 0,
  max = 100,
  label = '',
  showRatio = false,
  className = '',
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const isFull = value >= safeMax;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label || showRatio ? (
        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
          <span>{label}</span>
          {showRatio ? (
            <span className="font-semibold tabular-nums text-slate-900">
              {value}/{max}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            isFull ? 'bg-emerald-600' : 'bg-[#023E8A]'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
