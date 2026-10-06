import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

// Global Event Bus for Toasts (works both inside and outside React component tree)
const listeners = new Set();

let nextToastId = 1;

export function emitToast(type, message, title = '') {
  const id = nextToastId++;
  const toast = { id, type, message, title, createdAt: Date.now() };
  listeners.forEach((listener) => listener(toast));
  return id;
}

export const showToast = {
  success: (message, title = 'Success') => emitToast('success', message, title),
  error: (message, title = 'Error') => emitToast('error', message, title),
  info: (message, title = 'Notice') => emitToast('info', message, title),
  warning: (message, title = 'Warning') => emitToast('warning', message, title)
};

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handleNewToast = (toast) => {
      setToasts((prev) => [...prev, toast]);

      // Auto-dismiss after 4.5 seconds
      setTimeout(() => {
        setToasts((current) => current.filter((t) => t.id !== toast.id));
      }, 4500);
    };

    listeners.add(handleNewToast);
    return () => listeners.delete(handleNewToast);
  }, []);

  const handleDismiss = (id) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none select-none"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';

        return (
          <div
            key={toast.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl shadow-xl border backdrop-blur-md transition-all duration-300 transform translate-y-0 opacity-100 animate-in slide-in-from-bottom-5 ${
              isSuccess
                ? 'bg-emerald-950/90 text-emerald-100 border-emerald-700/60'
                : isError
                ? 'bg-rose-950/95 text-rose-100 border-rose-700/70'
                : isWarning
                ? 'bg-amber-950/90 text-amber-100 border-amber-700/60'
                : 'bg-slate-900/95 text-slate-100 border-slate-700/70'
            }`}
          >
            {/* Icon */}
            <div className="shrink-0 mt-0.5">
              {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
              {isError && <AlertCircle className="w-5 h-5 text-rose-400" />}
              {isWarning && <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {!isSuccess && !isError && !isWarning && <Info className="w-5 h-5 text-sky-400" />}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pr-1">
              {toast.title && (
                <h4 className="text-xs font-black tracking-wide uppercase opacity-90 leading-tight">
                  {toast.title}
                </h4>
              )}
              <p className="text-xs font-medium leading-relaxed mt-0.5 break-words">
                {toast.message}
              </p>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => handleDismiss(toast.id)}
              className="shrink-0 p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
