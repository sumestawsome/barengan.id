import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

const VARIANT_CLASSES = {
  primary: 'bg-[#023E8A] text-white hover:bg-[#022F6B] active:bg-[#012454]',
  secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200',
  soft: 'bg-[#EBF3FE] text-[#023E8A] hover:bg-[#DCEAFE]',
  outline: 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
};

const SIZE_CLASSES = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
};

/**
 * Tombol ikon kompak dengan sudut membulat ramah (rounded-lg) dan aria-label wajib.
 */
export default function IconButton({
  icon,
  ariaLabel,
  variant = 'ghost',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center rounded-lg shadow-none transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#023E8A]/25 disabled:opacity-50 disabled:cursor-not-allowed shrink-0',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.ghost,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : icon}
    </button>
  );
}
