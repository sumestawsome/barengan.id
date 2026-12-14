import { cn } from '@/lib/cn';

/**
 * Tabel data clean flat dengan pembungkus rounded-xl border-slate-200 dan divide-y.
 */
export function Table({ children, className = '', ...props }) {
  return (
    <div className={cn('rounded-xl border border-slate-200 bg-white overflow-x-auto', className)}>
      <table className="w-full text-left border-collapse" {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children, className = '', ...props }) {
  return (
    <thead className={cn('bg-slate-50 border-b border-slate-200', className)} {...props}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '', ...props }) {
  return (
    <tbody className={cn('divide-y divide-slate-200 bg-white', className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, className = '', ...props }) {
  return (
    <tr className={cn('hover:bg-slate-50/70 transition-colors duration-150', className)} {...props}>
      {children}
    </tr>
  );
}

export function TableHeader({ children, className = '', ...props }) {
  return (
    <th
      className={cn(
        'px-3 py-2.5 xl:px-4 xl:py-3 text-xs font-semibold text-slate-600 tracking-wide whitespace-nowrap',
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, className = '', ...props }) {
  return (
    <td
      className={cn('px-3 py-3 xl:px-4 xl:py-3.5 text-sm text-slate-700 align-middle', className)}
      {...props}
    >
      {children}
    </td>
  );
}

export default Table;
