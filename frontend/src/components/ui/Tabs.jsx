import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Navigasi tab clean flat mendukung mode controlled maupun uncontrolled.
 */
export default function Tabs({
  tabs = [],
  activeTab: controlledTab,
  defaultTab,
  onChange,
  className = '',
}) {
  const [internalTab, setInternalTab] = useState(() => defaultTab || tabs[0]?.key || '');
  const activeKey = controlledTab !== undefined ? controlledTab : internalTab;

  const handleSelect = (key) => {
    if (controlledTab === undefined) {
      setInternalTab(key);
    }
    onChange?.(key);
  };

  const activeItem = tabs.find((t) => t.key === activeKey);

  return (
    <div className={cn('space-y-4 min-w-0', className)}>
      <div className="border-b border-slate-200 flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const isActive = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelect(tab.key)}
              className={cn(
                'px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg border-b-2 transition-colors duration-150 cursor-pointer inline-flex items-center gap-2 -mb-px whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#023E8A]/25',
                isActive
                  ? 'border-[#023E8A] text-[#023E8A] bg-[#EBF3FE]/60'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined ? (
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                    isActive ? 'bg-[#023E8A] text-white' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeItem?.content ? <div>{activeItem.content}</div> : null}
    </div>
  );
}
