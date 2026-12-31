import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { usePos } from '../context/PosContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePos();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none no-print">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3.5 py-2.5 shadow-xl flex items-center gap-2.5 text-xs font-medium"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 dark:text-rose-600 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-blue-400 dark:text-blue-600 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            aria-label="Tutup notifikasi"
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
