import React from 'react';

export function Tabs({ tabs, activeTab, onChange, size = 'sm', className = '' }) {
  return (
    <div className={`max-w-full overflow-x-auto no-scrollbar ${className}`}>
    <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/60">
      {tabs.map((tab) => {
        const id = typeof tab === 'string' ? tab : tab.id;
        const label = typeof tab === 'string' ? tab : tab.label;
        const count = typeof tab === 'object' ? tab.count : undefined;
        const isActive = activeTab === id;

        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`flex min-h-10 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 font-medium rounded-lg transition-all duration-150 ${
              size === 'sm' ? 'text-xs' : 'text-sm'
            } ${
              isActive
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <span>{label}</span>
            {count !== undefined && (
              <span className={`px-1.5 py-0.2 text-[10px] rounded-full font-bold ${
                isActive ? 'bg-lime-100 text-lime-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
    </div>
  );
}
