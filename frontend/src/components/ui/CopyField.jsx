import { useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/cn';

/**
 * Kotak teks read-only (misal nomor rekening, nominal, atau kredensial Vault)
 * dengan font Sora tabular-nums, opsi masking, dan tombol Salin.
 */
export default function CopyField({
  value = '',
  label = '',
  masked = false,
  className = '',
}) {
  const [revealed, setRevealed] = useState(!masked);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      toast.success('Berhasil disalin!');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Gagal menyalin ke clipboard.');
    }
  };

  const displayValue = revealed ? value : '•'.repeat(Math.min(16, Math.max(8, String(value).length)));

  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? <span className="block text-xs font-medium text-slate-600">{label}</span> : null}
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums font-sans text-slate-900 truncate select-all">
          {displayValue}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {masked ? (
            <button
              type="button"
              onClick={() => setRevealed((prev) => !prev)}
              aria-label={revealed ? 'Sembunyikan nilai' : 'Tampilkan nilai'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors duration-150 cursor-pointer"
            >
              {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#023E8A] hover:bg-[#EBF3FE] transition-colors duration-150 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Tersalin' : 'Salin'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
