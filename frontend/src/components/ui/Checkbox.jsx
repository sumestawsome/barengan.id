import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Checkbox ramah dengan aksen Deep Trust Blue (#023E8A).
 */
export default function Checkbox({
  id,
  label = '',
  checked = false,
  onChange,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-start gap-2.5 select-none cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center mt-0.5 shrink-0">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="peer sr-only"
          {...props}
        />
        <span
          className={cn(
            'w-4 h-4 rounded border flex items-center justify-center transition-colors duration-150',
            checked
              ? 'bg-[#023E8A] border-[#023E8A] text-white'
              : 'bg-white border-slate-300 peer-focus:ring-2 peer-focus:ring-[#023E8A]/20'
          )}
        >
          {checked ? <Check className="w-3 h-3 stroke-[3]" /> : null}
        </span>
      </span>
      {label ? <span className="text-sm text-slate-700 leading-snug">{label}</span> : null}
    </label>
  );
}
