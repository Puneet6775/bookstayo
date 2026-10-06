import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:static print:p-0 print:block">
      {/* Backdrop with tint & blur matching backdrop-tint.png */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity print:hidden"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        className={`relative bg-white rounded-3xl shadow-modal border border-slate-100 w-full ${maxWidth} z-10 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-200 print:static print:w-full print:max-w-none print:shadow-none print:border-none print:rounded-none print:overflow-visible print:transform-none`}
      >
        {(title || showClose) && (
          <div className="p-6 pb-4 border-b border-slate-100 flex items-center justify-between print:hidden">
            <div>
              {title && <h2 className="text-xl font-bold text-slate-800">{title}</h2>}
              {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
            {showClose && (
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
        <div className="p-6 max-h-[80vh] overflow-y-auto custom-scrollbar overscroll-contain print:p-0 print:max-h-none print:overflow-visible">
          {children}
        </div>
      </div>
    </div>
  );
}
