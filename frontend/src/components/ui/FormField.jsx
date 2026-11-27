import { cn } from '@/lib/cn';

/**
 * Pembungkus input formulir dengan label, penanda wajib (*), petunjuk, dan pesan error.
 */
export default function FormField({
  label,
  htmlFor,
  required = false,
  hint = '',
  error = '',
  children,
  className = '',
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
          {label}
          {required ? <span className="text-red-500 ml-1">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="text-xs text-red-600 font-medium">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
