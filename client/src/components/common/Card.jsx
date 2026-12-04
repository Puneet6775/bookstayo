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
        <div className={`relative z-20 p-5 pb-4 border-b border-slate-50 flex flex-wrap items-center justify-between gap-3 ${headerClassName}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {title && (
              <div>
                <h3 className="font-bold text-slate-800 text-base leading-snug">{title}</h3>
                {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
              </div>
            )}
            {badge}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className={`p-5 ${bodyClassName}`}>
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
