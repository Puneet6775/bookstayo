import React from 'react';

export function Card({
  children,
  title,
  subtitle,
  badge,
  action,
  className = '',
  bodyClassName = '',
  headerClassName = '',
  footer,
  footerClassName = '',
  onClick,
  hover = false
}) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl border border-slate-100 shadow-subtle ${
        hover ? 'hover:shadow-card-hover hover:border-slate-200 transition-all duration-200 cursor-pointer' : ''
      } ${className}`}
    >
      {(title || badge || action) && (
        <div className={`relative z-20 flex flex-col items-stretch gap-3 border-b border-slate-50 p-4 pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5 ${headerClassName}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            {title && (
              <div>
                <h3 className="font-bold text-slate-800 text-base leading-snug">{title}</h3>
                {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
              </div>
            )}
            {badge}
          </div>
          {action && <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">{action}</div>}
        </div>
      )}
      <div className={`p-4 sm:p-5 ${bodyClassName}`}>
        {children}
      </div>
      {footer && (
        <div className={`p-4 px-5 bg-slate-50/50 border-t border-slate-50 rounded-b-2xl ${footerClassName}`}>
          {footer}
        </div>
      )}
    </div>
  );
}
