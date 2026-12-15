import { cn } from '@/lib/cn';

const VARIANT_CLASSES = {
  neutral: 'bg-slate-100 text-slate-700',
  primary: 'bg-[#EBF3FE] text-[#023E8A]',
  accent: 'bg-indigo-50 text-indigo-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  info: 'bg-sky-50 text-sky-700',
};

/**
 * Soft Tinted Pill Badge tanpa garis luar tebal.
 */
export default function Badge({ children, variant = 'neutral', className = '', ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold font-sans',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
