import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { isLiveSyncEnabled } from '../services/api';

interface AdminUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerify: (adminKey: string) => Promise<void>;
}

export function AdminUnlockModal({
  isOpen,
  onClose,
  onVerify,
}: AdminUnlockModalProps) {
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const liveMode = isLiveSyncEnabled();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setError('Vui lòng nhập mã khóa quản lý (ADMIN_KEY).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onVerify(trimmed);
      setKeyInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xác thực thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Mở khóa quyền Quản lý (Khang)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mã khóa được xác thực trực tiếp phía server (Apps Script)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!liveMode && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Chế độ dữ liệu mẫu:</strong> Nhập bất kỳ mã khóa nào để trải nghiệm quyền quản lý. Khi gắn URL Google Apps Script, hệ thống sẽ kiểm tra khớp với <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/60">ADMIN_KEY</code> trong Script Properties.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="admin-key-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Mã khóa quản lý (ADMIN_KEY)
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-key-input"
                type="password"
                autoFocus
                autoComplete="off"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Nhập mã khóa bảo mật..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Lưu tạm trong phiên làm việc hiện tại (<code className="text-[11px]">sessionStorage</code>) và tự xóa khi đóng tab hoặc bấm khóa lại.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Mở khóa quản lý
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
