import {
  Cloud,
  Database,
  Home,
  Lock,
  LockOpen,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sun,
  UserRound,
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
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
      {/* Connection Status Banner */}
      <div
        className={`border-b px-4 py-1.5 text-xs ${
          isLiveSync
            ? 'border-emerald-200/70 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            {isLiveSync ? (
              <>
                <Cloud className="h-3.5 w-3.5 shrink-0" />
                <span>Đã đồng bộ Google Sheets (hai chiều qua Apps Script)</span>
              </>
            ) : (
              <>
                <Database className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Chế độ dữ liệu mẫu (local) — Chưa cấu hình{' '}
                  <code className="rounded bg-amber-200/60 px-1 py-0.5 text-[11px] dark:bg-amber-900/60">
                    VITE_APPS_SCRIPT_URL
                  </code>
                </span>
              </>
            )}
          </div>

          {!isLiveSync && onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-amber-900 underline-offset-2 hover:underline dark:text-amber-200"
            >
              <RotateCcw className="h-3 w-3" />
              Khôi phục dữ liệu mẫu
            </button>
          )}
        </div>
      </div>

      {/* Main Nav */}
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-sm">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                Phòng 1204
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quản lý & chia tiền sinh hoạt hằng tháng
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* User Switcher */}
            <button
              type="button"
              onClick={onOpenUserSelect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-teal-400 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-500"
              title="Đổi thành viên đang chọn"
            >
              <UserRound className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{currentUser ?? 'Chọn tên'}</span>
              <span className="text-[10px] font-normal text-slate-400">Đổi</span>
            </button>

            {/* Admin Unlock / Lock */}
            {isAdminUnlocked ? (
              <button
                type="button"
                onClick={onLockAdmin}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/60"
                title="Khóa lại quyền quản lý"
              >
                <ShieldOff className="h-3.5 w-3.5" />
                <span>Khóa quản lý</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminUnlock}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-amber-400 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-500 dark:hover:text-amber-300"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Mở khóa quản lý</span>
              </button>
            )}

            {/* Dark/Light toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Chuyển chế độ Sáng/Tối"
              title={darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Month Selector Bar */}
        {selectedMonth && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="month-selector"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Đang chỉnh sửa:
              </label>
              <select
                id="month-selector"
                value={selectedMonth.monthLabel}
                onChange={(e) => onSelectMonth(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {months.map((m) => (
                  <option key={m.monthLabel} value={m.monthLabel}>
                    {m.monthLabel}
                  </option>
                ))}
              </select>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isLocked
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="h-3 w-3" />
                    Đã khóa sổ
                  </>
                ) : (
                  <>
                    <LockOpen className="h-3 w-3" />
                    Đang mở
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:text-teal-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500"
              title="Kéo lại dữ liệu mới nhất từ Google Sheets"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-teal-600' : ''}`}
              />
              <span>Làm mới</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
