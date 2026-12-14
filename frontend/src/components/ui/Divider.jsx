import { cn } from '@/lib/cn';

/**
 * Garis pemisah horizontal halus dengan dukungan label di tengah.
 */
export default function Divider({ label = '', className = '' }) {
  if (!label) {
    return <hr className={cn('border-t border-slate-200 my-4', className)} />;
  }

  return (
    <div className={cn('relative flex items-center my-4', className)}>
      <div className="flex-grow border-t border-slate-200" />
      <span className="shrink-0 text-xs text-slate-400 bg-white px-3 font-medium">{label}</span>
      <div className="flex-grow border-t border-slate-200" />
    </div>
  );
}
