import { cn } from '@/lib/cn';

const HEADING_CLASSES = {
  h1: 'text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900',
  h2: 'text-xl sm:text-2xl font-bold tracking-tight text-slate-900',
  h3: 'text-lg font-bold text-slate-900',
  h4: 'text-base font-semibold text-slate-800',
};

/**
 * Komponen tipografi judul dengan hierarki font Sora.
 */
export default function Heading({ as = 'h2', children, className = '', ...props }) {
  const Tag = HEADING_CLASSES[as] ? as : 'h2';
  return (
    <Tag className={cn('font-sans', HEADING_CLASSES[Tag], className)} {...props}>
      {children}
    </Tag>
  );
}
