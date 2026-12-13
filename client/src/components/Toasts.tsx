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
            ? 'border-[#FF6B6B]/45 bg-[#2A1520] text-[#FFB2B2]'
            : toast.variant === 'success'
              ? 'border-[#7C5CFF]/45 bg-[#1D1B38] text-[#D7CEFF]'
              : 'border-[#232942] bg-[#141829] text-[#F3F4F8]';

        return (
          <div
            key={toast.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur ${tone}`}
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
