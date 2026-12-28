import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const styles = {
    success: 'bg-studio-ink text-white border-studio-ink',
    error: 'bg-red-700 text-white border-red-800',
    info: 'bg-white text-studio-ink border-studio-line',
  };

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
      ? AlertCircle
      : Info;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
      <div
        className={`flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-studio border text-[12px] font-medium ${
          styles[toast.type] || styles.info
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="ml-1 opacity-75 hover:opacity-100"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
