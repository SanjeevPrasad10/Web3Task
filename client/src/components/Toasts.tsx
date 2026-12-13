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
            ? 'border-[#C84B31]/40 bg-[#FBF0ED] text-[#8E2A16]'
            : toast.variant === 'success'
              ? 'border-[#2A6F68]/40 bg-[#EEF6F5] text-[#1D524C]'
              : 'border-[#E5DDD0] bg-[#F2ECE1] text-[#1E1B18]';

        return (
          <div
            key={toast.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-md ${tone}`}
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
