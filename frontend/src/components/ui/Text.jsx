import { cn } from '@/lib/cn';

const VARIANT_CLASSES = {
  body: 'text-sm sm:text-base text-slate-700 leading-relaxed',
  muted: 'text-sm text-slate-500',
  small: 'text-xs text-slate-600',
  caption: 'text-xs text-slate-400',
  numeric: 'text-sm font-semibold tabular-nums font-sans text-slate-900',
  mono: 'text-sm font-semibold tabular-nums font-sans text-slate-900',
};

/**
 * Komponen teks seragam dengan dukungan angka tabular-nums tanpa font monospace.
 */
export default function Text({ as = 'p', variant = 'body', children, className = '', ...props }) {
  const Tag = as;
  return (
    <Tag className={cn('font-sans', VARIANT_CLASSES[variant] || VARIANT_CLASSES.body, className)} {...props}>
      {children}
    </Tag>
  );
}
