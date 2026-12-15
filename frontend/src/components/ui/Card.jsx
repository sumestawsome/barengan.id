import { cn } from '@/lib/cn';

/**
 * Kartu permukaan clean flat (.surface-card) tanpa bayangan.
 */
export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={cn('min-w-0 bg-white border border-slate-200 rounded-xl shadow-none', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', ...props }) {
  return (
    <div className={cn('px-5 py-4 border-b border-slate-200', className)} {...props}>
      {children}
    </div>
  );
}

export function CardBody({ children, className = '', ...props }) {
  return (
    <div className={cn('p-5', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '', ...props }) {
  return (
    <div className={cn('px-5 py-4 border-t border-slate-200 bg-slate-50/50 rounded-b-xl', className)} {...props}>
      {children}
    </div>
  );
}

export default Card;
