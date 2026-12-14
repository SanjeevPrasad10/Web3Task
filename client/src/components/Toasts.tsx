import { X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastsProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-xs flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const tone =
          toast.variant === 'error'
            ? 'border-rose-400/35 bg-[#241616] text-rose-200'
            : toast.variant === 'success'
              ? 'border-[#C89B4B]/35 bg-[#211B13] text-[#E5C98B]'
              : 'border-[#2B2320] bg-[#1A1514] text-[#E5DCD5]';

        return (
          <div
            key={toast.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg shadow-black/30 backdrop-blur ${tone}`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
