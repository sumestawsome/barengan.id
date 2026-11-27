import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import { cn } from '@/lib/cn';

/**
 * Header bagian halaman yang menampilkan eyebrow, judul, subjudul, dan slot aksi.
 */
export default function SectionHeader({
  eyebrow = '',
  title,
  subtitle = '',
  actions = null,
  className = '',
}) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6', className)}>
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wider text-[#023E8A]">{eyebrow}</p>
        ) : null}
        <Heading as="h2">{title}</Heading>
        {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
      </div>
      {actions ? <div className="flex items-center gap-2.5 shrink-0">{actions}</div> : null}
    </div>
  );
}
