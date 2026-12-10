import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  showClose = true
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center p-0 sm:items-center sm:p-4 print:static print:p-0 print:block">
      {/* Backdrop with tint & blur matching backdrop-tint.png */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity print:hidden"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        className={`relative flex h-[100dvh] max-h-[100dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-none border border-slate-100 bg-white shadow-modal z-10 sm:h-auto sm:max-h-[92vh] sm:rounded-3xl print:static print:w-full print:max-w-none print:transform-none print:overflow-visible print:rounded-none print:border-none print:shadow-none`}
      >
        {(title || showClose) && (
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-5 sm:px-6 print:hidden">
            <div>
              {title && <h2 className="text-xl font-bold text-slate-800">{title}</h2>}
              {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
            {showClose && (
              <button
                onClick={onClose}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar overscroll-contain print:max-h-none print:overflow-visible print:p-0">
          {children}
        </div>
        {footer && (
          <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200/90 bg-slate-50/95 p-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.03)] sm:px-6 print:hidden">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
