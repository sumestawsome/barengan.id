import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import { cn } from '@/lib/cn';

/**
 * Header halaman standar (h1, eyebrow opsional, subjudul, dan slot aksi/status responsif).
 */
export default function PageHeader({
  eyebrow = '',
  title,
  subtitle = '',
  actions = null,
  className = '',
}) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wider text-[#023E8A]">
            {eyebrow}
          </p>
        ) : null}
        <Heading as="h1" className="break-words text-xl font-bold text-slate-900 sm:text-2xl">
          {title}
        </Heading>
        {subtitle ? <Text className="text-sm text-slate-600">{subtitle}</Text> : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      ) : null}
    </header>
  );
}
