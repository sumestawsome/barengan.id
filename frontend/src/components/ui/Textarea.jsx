import { cn } from '@/lib/cn';

/**
 * Textarea clean flat dengan penghitung karakter tabular-nums opsional.
 */
export default function Textarea({
  rows = 4,
  error = false,
  maxLength,
  value,
  className = '',
  ...props
}) {
  const currentLen = typeof value === 'string' ? value.length : 0;

  return (
    <div className="space-y-1">
      <textarea
        rows={rows}
        maxLength={maxLength}
        value={value}
        className={cn(
          'w-full rounded-lg border bg-white p-3 text-sm text-slate-900 font-sans placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500',
          error
            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
            : 'border-slate-300 focus:border-[#023E8A] focus:ring-[#023E8A]/15',
          className
        )}
        {...props}
      />
      {maxLength ? (
        <div className="text-right text-xs text-slate-400 tabular-nums font-sans">
          {currentLen}/{maxLength}
        </div>
      ) : null}
    </div>
  );
}
