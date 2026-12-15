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
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-base gap-2',
};

/**
 * Tombol utama Barengan.id bergaya Clean Flat & Family-Friendly Rounded (rounded-lg).
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled = false,
  leftIcon = null,
  rightIcon = null,
  fullWidth = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-semibold font-sans shadow-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#023E8A]/30 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : leftIcon ? (
        <span className="inline-flex items-center shrink-0">{leftIcon}</span>
      ) : null}
      <span className="inline-flex items-center justify-center gap-1.5 min-w-0">{children}</span>
      {!isLoading && rightIcon ? (
        <span className="inline-flex items-center shrink-0">{rightIcon}</span>
      ) : null}
    </button>
  );
}
