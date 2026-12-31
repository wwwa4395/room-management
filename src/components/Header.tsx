import {
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldOff,
  Sun,
  User,
} from 'lucide-react';
import type { MemberName, MonthBlock } from '../types';

interface HeaderProps {
  isLiveSync: boolean;
  months: MonthBlock[];
  selectedMonth: MonthBlock | null;
  onSelectMonth: (monthLabel: string) => void;
  currentUser: MemberName | null;
  onOpenUserSelect: () => void;
  isAdminUnlocked: boolean;
  onOpenAdminUnlock: () => void;
  onLockAdmin: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onResetDemo?: () => void;
}

export function Header({
  isLiveSync,
  months,
  selectedMonth,
  onSelectMonth,
  currentUser,
  onOpenUserSelect,
  isAdminUnlocked,
  onOpenAdminUnlock,
  onLockAdmin,
  darkMode,
  onToggleDarkMode,
  isRefreshing,
  onRefresh,
  onResetDemo,
}: HeaderProps) {
  const isLocked = selectedMonth?.status === 'Đã khóa sổ';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-card)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
        {/* Left: Brand + Sync Status + Month Picker */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-primary)] text-xs font-bold text-[var(--color-on-primary)]">
              12
            </span>
            <h1 className="text-[15px] font-semibold tracking-tight text-[var(--color-foreground)]">
              Phòng 1204
            </h1>
            <span
              title={
                isLiveSync
                  ? 'Đã đồng bộ Google Sheets'
                  : 'Chế độ dữ liệu mẫu (chưa gắn VITE_APPS_SCRIPT_URL)'
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isLiveSync
                  ? 'bg-[var(--color-accent-tint)] text-[#047857] dark:text-[#34D399]'
                  : 'bg-[var(--color-warning-tint)] text-[var(--color-warning)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isLiveSync ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-warning)]'
                }`}
              />
              <span className="hidden sm:inline">
                {isLiveSync ? 'Google Sheets' : 'Dữ liệu mẫu'}
              </span>
            </span>
          </div>

          {selectedMonth && (
            <>
              <span className="hidden h-4 w-px bg-[var(--color-border)] sm:inline-block" />

              <div className="flex items-center gap-2">
                <select
                  id="month-selector"
                  aria-label="Chọn tháng"
                  value={selectedMonth.monthLabel}
                  onChange={(e) => onSelectMonth(e.target.value)}
                  className="min-h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] sm:min-h-8"
                >
                  {months.map((m) => (
                    <option key={m.monthLabel} value={m.monthLabel}>
                      {m.monthLabel}
                    </option>
                  ))}
                </select>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isLocked
                      ? 'bg-[var(--color-destructive-tint)] text-[var(--color-destructive)]'
                      : 'bg-[var(--color-accent-tint)] text-[#047857] dark:text-[#34D399]'
                  }`}
                >
                  {isLocked && <Lock className="h-2.5 w-2.5" aria-hidden="true" />}
                  {isLocked ? 'Đã khóa sổ' : 'Đang mở'}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right: Actions (touch-friendly min-h-10 on mobile, compact on desktop) */}
        <div className="flex items-center gap-1.5">
          {!isLiveSync && onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] transition hover:border-[var(--color-secondary)] hover:text-[var(--color-foreground)] sm:min-h-8"
              title="Khôi phục dữ liệu mẫu"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Đặt lại mẫu</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] disabled:opacity-50 sm:min-h-8"
            aria-label="Làm mới dữ liệu"
            title="Làm mới dữ liệu"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[var(--color-muted-foreground)] ${isRefreshing ? 'animate-spin text-[var(--color-secondary)]' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={onOpenUserSelect}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] sm:min-h-8"
            aria-label={`Đổi thành viên (đang chọn ${currentUser ?? 'chưa chọn'})`}
            title="Đổi thành viên"
          >
            <User className="h-3.5 w-3.5 text-[var(--color-secondary)]" aria-hidden="true" />
            <span>{currentUser ?? 'Chọn tên'}</span>
          </button>

          {isAdminUnlocked ? (
            <button
              type="button"
              onClick={onLockAdmin}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-tint)] px-2.5 py-1.5 text-xs font-medium text-[#1E40AF] transition hover:opacity-90 dark:text-[#93C5FD] sm:min-h-8"
              aria-label="Khóa quyền quản lý"
              title="Khóa quyền quản lý"
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Khóa QL</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminUnlock}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] transition hover:border-[var(--color-secondary)] hover:text-[var(--color-foreground)] sm:min-h-8"
              aria-label="Mở khóa quản lý"
              title="Mở khóa quản lý (Khang)"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Quản lý</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] transition hover:border-[var(--color-secondary)] hover:text-[var(--color-foreground)] sm:min-h-8 sm:min-w-8"
            aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={darkMode ? 'Giao diện sáng' : 'Giao diện tối'}
          >
            {darkMode ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
