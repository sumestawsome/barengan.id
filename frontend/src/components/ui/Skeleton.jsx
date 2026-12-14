import { cn } from '@/lib/cn';

/**
 * Placeholder loading lembut berbentuk rounded-lg.
 */
export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={cn('animate-pulse bg-slate-200/80 rounded-lg', className)} />;
}
