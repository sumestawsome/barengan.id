import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Accordion Clean Flat & Friendly Rounded yang dapat digunakan ulang untuk FAQ maupun informasi bertahap.
 */
export default function Accordion({
  items = [],
  allowMultiple = true,
  defaultOpenIds = [],
  className = '',
}) {
  const [openIds, setOpenIds] = useState(defaultOpenIds);

  const toggleItem = (id) => {
    setOpenIds((prev) => {
      const exists = prev.includes(id);
      if (allowMultiple) {
        return exists ? prev.filter((item) => item !== id) : [...prev, id];
      }
      return exists ? [] : [id];
    });
  };

  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-2.5', className)}>
      {items.map((item, idx) => {
        const itemId = item?.id ?? `acc-${idx}`;
        const isOpen = openIds.includes(itemId);
        const panelId = `accordion-panel-${String(itemId)}`;

        return (
          <div
            key={itemId}
            className="rounded-xl border border-slate-200 bg-white shadow-none transition-colors duration-150 hover:border-slate-300"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggleItem(itemId)}
              className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#023E8A]/30"
            >
              <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">
                {item.title}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150',
                  isOpen && 'rotate-180 text-[#023E8A]'
                )}
              />
            </button>
            {isOpen ? (
              <div
                id={panelId}
                className="border-t border-slate-100 px-4 pb-4 pt-3 text-sm leading-relaxed text-slate-600"
              >
                {item.content}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
