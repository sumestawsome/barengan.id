import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Dropdown select ramping presisi (h-10, rounded-lg) dengan ikon ChevronDown.
 */
export default function Select({
  options = [],
  placeholder = '',
  error = false,
  children,
  className = '',
  ...props
}) {
  return (
    <div className="relative">
      <select
        className={cn(
          'w-full h-10 appearance-none rounded-lg border bg-white pl-3 pr-9 text-sm text-slate-900 font-sans transition-colors duration-150 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 cursor-pointer',
          error
            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
            : 'border-slate-300 focus:border-[#023E8A] focus:ring-[#023E8A]/15',
          className
        )}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.length > 0
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}
