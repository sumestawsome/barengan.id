import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

const VARIANT_CONFIG = {
  info: {
    container: 'bg-[#EBF3FE] text-[#023E8A]',
    icon: Info,
  },
  success: {
    container: 'bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
  },
  warning: {
    container: 'bg-amber-50 text-amber-800',
    icon: AlertCircle,
  },
  danger: {
    container: 'bg-red-50 text-red-800',
    icon: XCircle,
  },
};

/**
 * Banner notifikasi inline soft tinted tanpa garis luar tebal (rounded-xl).
 */
export default function Alert({
  variant = 'info',
  title = '',
  children,
  onClose,
  className = '',
}) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const Icon = cfg.icon;

  return (
    <div
      role="alert"
      className={cn('rounded-xl p-4 flex items-start justify-between gap-3', cfg.container, className)}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Icon className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-sm">
          {title ? <p className="font-bold">{title}</p> : null}
          {children ? <div className="opacity-90 leading-relaxed">{children}</div> : null}
        </div>
      </div>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
          className="p-1 rounded-lg hover:bg-black/5 transition-colors duration-150 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  );
}
