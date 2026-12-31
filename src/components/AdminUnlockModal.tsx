import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { isLiveSyncEnabled } from '../services/api';
import { useModalA11y } from './useModalA11y';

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
  const dialogRef = useModalA11y(isOpen, onClose);
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const liveMode = isLiveSyncEnabled();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setError('Vui lòng nhập mã khóa quản lý.');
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-unlock-title"
        className="w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="admin-unlock-title"
              className="text-base font-semibold text-[var(--color-foreground)]"
            >
              Mở khóa quản lý
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
              Dành cho Khang · Lưu tạm trong phiên hiện tại
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
            aria-label="Đóng hộp thoại mở khóa quản lý"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!liveMode && (
          <div className="mt-3.5 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-tint)] px-3 py-2 text-xs text-[var(--color-warning)]">
            Chế độ dữ liệu mẫu: nhập bất kỳ mã nào để mở khóa. Khi gắn Google Apps Script, mã sẽ xác thực với <code className="font-mono">ADMIN_KEY</code> trên server.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="admin-key-input"
              className="block text-[11px] font-medium text-[var(--color-muted-foreground)]"
            >
              Mã khóa quản lý (ADMIN_KEY)
            </label>
            <input
              id="admin-key-input"
              type="password"
              autoFocus
              autoComplete="off"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Nhập mã khóa..."
              className="mt-1.5 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-sm text-[var(--color-foreground)]"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] sm:min-h-9"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] disabled:opacity-55 sm:min-h-9"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Mở khóa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
