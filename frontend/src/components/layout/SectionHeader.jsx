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
    <div
      className={cn(
        'mb-6 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end',
        className
      )}
    >
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#023E8A]">
            {eyebrow}
          </p>
        ) : null}
        <Heading as="h2">{title}</Heading>
        {subtitle ? (
          <Text variant="muted" className="mt-2.5 leading-relaxed">
            {subtitle}
          </Text>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
