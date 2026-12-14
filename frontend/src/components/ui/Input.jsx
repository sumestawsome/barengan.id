import { cn } from '@/lib/cn';

/**
 * Input teks standar ramping presisi (h-10, rounded-lg) dengan dukungan leftAddon & rightAddon.
 */
export default function Input({
  type = 'text',
  error = false,
  leftAddon = null,
  rightAddon = null,
  className = '',
  ...props
}) {
  return (
    <div className="relative flex items-center">
      {leftAddon ? (
        <span className="absolute left-3 inline-flex items-center text-slate-400 pointer-events-none">
          {leftAddon}
        </span>
      ) : null}
      <input
        type={type}
        className={cn(
          'w-full h-10 rounded-lg border bg-white px-3 text-sm text-slate-900 font-sans placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
          error
            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
            : 'border-slate-300 focus:border-[#023E8A] focus:ring-[#023E8A]/15',
          leftAddon && 'pl-9',
          rightAddon && 'pr-10',
          className
        )}
        {...props}
      />
      {rightAddon ? (
        <span className="absolute right-2.5 inline-flex items-center">{rightAddon}</span>
      ) : null}
    </div>
  );
}
