import React from 'react';

export function ActivePill({ active, disabled = false, onChange, className = '' }) {
  const choose = (event, next) => {
    event.stopPropagation();
    if (!disabled && next !== active) onChange(next);
  };
  return (
    <div
      role="group"
      aria-label="Hotel visibility"
      className={`relative grid h-7 w-[9.5rem] shrink-0 grid-cols-2 rounded-full border bg-white/95 p-0.5 text-[10px] font-bold shadow-md ${active ? 'border-emerald-600' : 'border-rose-600'} ${disabled ? 'opacity-70' : ''} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-full shadow-sm transition-transform duration-200 ${active ? 'translate-x-0 bg-emerald-500' : 'translate-x-full bg-rose-600'}`}
      />
      <button
        type="button"
        disabled={disabled}
        aria-pressed={active}
        onClick={(event) => choose(event, true)}
        className={`relative z-10 flex items-center justify-center gap-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${active ? 'text-white' : 'text-slate-500'}`}
      >
        {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
        Active
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={!active}
        onClick={(event) => choose(event, false)}
        className={`relative z-10 flex items-center justify-center gap-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${active ? 'text-slate-500' : 'text-white'}`}
      >
        {!active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
        Inactive
      </button>
    </div>
  );
}
