import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AbsentDatePickerModal } from './components/AbsentDatePickerModal';
import { AdminNotesCard } from './components/AdminNotesCard';
import { AdminPanel } from './components/AdminPanel';
import { AdminUnlockModal } from './components/AdminUnlockModal';
import { AuditLogPanel } from './components/AuditLogPanel';
import { CreateMonthModal } from './components/CreateMonthModal';
import { ExpenseTable } from './components/ExpenseTable';
import { Header } from './components/Header';
import { MemberSummaryCard } from './components/MemberSummaryCard';
import { UserSelectModal } from './components/UserSelectModal';
import { WaterManagementPanel } from './components/WaterManagementPanel';
import { ADMIN_MEMBER, MEMBERS } from './constants/room';
import {
  addWaterEntry,
  confirmMemberPayment,
  createNewMonth,
  deleteWaterEntry,
  fetchAllData,
  isLiveSyncEnabled,
  resetMockDb,
  toggleMemberPayment,
  toggleMonthLock,
  updateMemberDays,
  updateMonthBills,
  updateMonthDateRange,
  updateMonthNotes,
  verifyAdminKey,
} from './services/api';
import type {
  AppDatabase,
  BillsInput,
  DateRangeInput,
  MemberName,
  MonthBlock,
  NotesInput,
} from './types';
import { computeMonth } from './utils/calculations';
import { compareMonthLabels } from './utils/dateUtils';

const USER_STORAGE_KEY = 'phong1204_current_user';
const ADMIN_SESSION_KEY = 'phong1204_admin_key';
const THEME_STORAGE_KEY = 'phong1204_theme';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

function getInitialUser(): MemberName | null {
  try {
    const saved = localStorage.getItem(USER_STORAGE_KEY) as MemberName | null;
    if (saved && MEMBERS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return null;
}

function getInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

function getInitialAdminKey(): string {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function App() {
  const liveSync = isLiveSyncEnabled();

  const [db, setDb] = useState<AppDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedMonthLabel, setSelectedMonthLabel] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<MemberName | null>(getInitialUser);
  const [adminKey, setAdminKey] = useState<string>(getInitialAdminKey);
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);

  // Modals
  const [isUserModalOpen, setIsUserModalOpen] = useState<boolean>(() => !getInitialUser());
  const [isAdminUnlockOpen, setIsAdminUnlockOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isCreateMonthOpen, setIsCreateMonthOpen] = useState(false);

  // Interactive states
  const [draftBills, setDraftBills] = useState<BillsInput | null>(null);
  const [busyMember, setBusyMember] = useState<MemberName | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isAdminUnlocked = Boolean(adminKey);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3800);
  }, []);

  // Apply Dark/Light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  // Initial load & refresh
  const loadData = useCallback(
    async (options: { isRefresh?: boolean } = {}) => {
      if (options.isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const data = await fetchAllData();
        setDb(data);

        const sorted = [...data.months].sort((a, b) =>
          compareMonthLabels(b.monthLabel, a.monthLabel),
        );

        setSelectedMonthLabel((prev) => {
          if (prev && sorted.some((m) => m.monthLabel === prev)) {
            return prev;
          }
          return sorted[0]?.monthLabel ?? '';
        });

        if (options.isRefresh) {
          showToast('success', 'Đã đồng bộ dữ liệu mới nhất.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu.';
        setLoadError(msg);
        if (options.isRefresh) {
          showToast('error', msg);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Sorted months newest-first
  const sortedMonths = useMemo(() => {
    if (!db) return [];
    return [...db.months].sort((a, b) => compareMonthLabels(b.monthLabel, a.monthLabel));
  }, [db]);

  const selectedMonth: MonthBlock | null = useMemo(() => {
    if (!sortedMonths.length) return null;
    return (
      sortedMonths.find((m) => m.monthLabel === selectedMonthLabel) ?? sortedMonths[0]
    );
  }, [sortedMonths, selectedMonthLabel]);

  // Apply live draft bill overrides (if Admin is editing bills before Save)
  const displayMonth: MonthBlock | null = useMemo(() => {
    if (!selectedMonth) return null;
    if (!draftBills) return selectedMonth;
    return {
      ...selectedMonth,
      ...draftBills,
      members: selectedMonth.members.map((m) => ({
        ...m,
        sheetComputed: undefined,
      })),
    };
  }, [selectedMonth, draftBills]);

  const computedMonth = useMemo(() => {
    if (!displayMonth || !db) return null;
    return computeMonth(displayMonth, db.waterLogs, {
      useSheetValues: !draftBills,
    });
  }, [displayMonth, db, draftBills]);

  // Helper to merge updated month/logs into state
  const applyUpdatedMonth = useCallback(
    (
      updatedMonth: MonthBlock | null,
      extra?: { waterLogs?: AppDatabase['waterLogs']; auditLogs?: AppDatabase['auditLogs'] },
    ) => {
      setDb((prev) => {
        if (!prev) return prev;
        let months = prev.months;
        if (updatedMonth) {
          const exists = months.some((m) => m.monthLabel === updatedMonth.monthLabel);
          months = exists
            ? months.map((m) =>
                m.monthLabel === updatedMonth.monthLabel ? updatedMonth : m,
              )
            : [...months, updatedMonth];
        }
        return {
          months,
          waterLogs: extra?.waterLogs ?? prev.waterLogs,
          auditLogs: extra?.auditLogs ?? prev.auditLogs,
        };
      });
    },
    [],
  );

  // Handlers
  const handleSelectUser = (member: MemberName) => {
    setCurrentUser(member);
    localStorage.setItem(USER_STORAGE_KEY, member);
    setIsUserModalOpen(false);

    // Khi chọn tên Khang (Admin) mà chưa mở khóa -> mở form nhập mã khóa quản lý
    if (member === ADMIN_MEMBER && !isAdminUnlocked) {
      setIsAdminUnlockOpen(true);
    }
  };

  const handleVerifyAdmin = async (key: string) => {
    const res = await verifyAdminKey(key);
    if (!res.ok) {
      throw new Error(res.error || 'Mã khóa quản lý không đúng.');
    }
    sessionStorage.setItem(ADMIN_SESSION_KEY, key);
    setAdminKey(key);
    showToast('success', 'Đã mở khóa quyền Quản lý trong phiên làm việc này.');
  };

  const handleLockAdmin = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAdminKey('');
    setDraftBills(null);
    showToast('success', 'Đã khóa lại quyền Quản lý.');
  };

  const handleAdminError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Thao tác thất bại.';
    if (msg.includes('ADMIN_KEY') || msg.includes('Mã khóa')) {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      setAdminKey('');
      setIsAdminUnlockOpen(true);
    }
    showToast('error', msg);
    throw err instanceof Error ? err : new Error(msg);
  };

  const handleSaveAbsentDays = async (
    daysStayed: number,
    absentDatesText: string,
    absentDates: string[],
  ) => {
    if (!selectedMonth || !currentUser) return;
    try {
      const res = await updateMemberDays({
        monthLabel: selectedMonth.monthLabel,
        member: currentUser,
        actor: currentUser,
        daysStayed,
        absentDatesText,
        absentDates,
        adminKey: adminKey || undefined,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast('success', `Đã cập nhật ngày ở (${daysStayed} ngày) cho ${currentUser}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu ngày ở.';
      showToast('error', msg);
      throw err;
    }
  };

  const handleToggleOwnPayment = async () => {
    if (!selectedMonth || !currentUser) return;
    setBusyMember(currentUser);
    try {
      const res = await toggleMemberPayment({
        monthLabel: selectedMonth.monthLabel,
        member: currentUser,
        actor: currentUser,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      const updated = res.month.members.find((m) => m.name === currentUser);
      showToast(
        'success',
        updated?.paymentStatus === 'Chờ xác nhận'
          ? 'Đã gửi báo chuyển khoản — chờ Khang xác nhận.'
          : 'Đã hủy báo chuyển khoản.',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể cập nhật thanh toán.');
    } finally {
      setBusyMember(null);
    }
  };

  const handleAdminConfirmPayment = async (member: MemberName, confirmed: boolean) => {
    if (!selectedMonth || !isAdminUnlocked) return;
    setBusyMember(member);
    try {
      const res = await confirmMemberPayment({
        monthLabel: selectedMonth.monthLabel,
        member,
        actor: currentUser ?? ADMIN_MEMBER,
        confirmed,
        adminKey,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast(
        'success',
        confirmed
          ? `Đã xác nhận ${member} hoàn tất chuyển khoản.`
          : `Đã chuyển trạng thái của ${member} về Chưa đóng.`,
      );
    } catch (err) {
      try {
        handleAdminError(err);
      } catch {
        // already toasted
      }
    } finally {
      setBusyMember(null);
    }
  };

  const handleAddWater = async (params: {
    member: 'Minh' | 'Trọng';
    date: string;
    bottles: number;
  }) => {
    if (!selectedMonth || !currentUser) return;
    const res = await addWaterEntry({
      monthLabel: selectedMonth.monthLabel,
      actor: currentUser,
      ...params,
    });
    applyUpdatedMonth(res.month, {
      waterLogs: res.waterLogs,
      auditLogs: res.auditLogs,
    });
    showToast(
      'success',
      `Đã ghi +${params.bottles} bình nước (${params.member}).`,
    );
  };

  const handleDeleteWater = async (id: string) => {
    if (!currentUser) return;
    const res = await deleteWaterEntry({ id, actor: currentUser });
    applyUpdatedMonth(res.month, {
      waterLogs: res.waterLogs,
      auditLogs: res.auditLogs,
    });
    showToast('success', 'Đã xóa lượt lấy nước.');
  };

  const handleSaveBills = async (bills: BillsInput) => {
    if (!selectedMonth || !isAdminUnlocked) return;
    try {
      const res = await updateMonthBills({
        monthLabel: selectedMonth.monthLabel,
        actor: currentUser ?? ADMIN_MEMBER,
        adminKey,
        bills,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast('success', `Đã lưu hóa đơn ${selectedMonth.monthLabel}.`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleSaveDateRange = async (input: DateRangeInput) => {
    if (!selectedMonth || !isAdminUnlocked) return;
    try {
      const res = await updateMonthDateRange({
        monthLabel: selectedMonth.monthLabel,
        actor: currentUser ?? ADMIN_MEMBER,
        adminKey,
        input,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast(
        'success',
        `Đã cập nhật giới hạn Date Picker ngày vắng cho ${selectedMonth.monthLabel}.`,
      );
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleSaveNotes = async (notes: NotesInput) => {
    if (!selectedMonth || !isAdminUnlocked) return;
    try {
      const res = await updateMonthNotes({
        monthLabel: selectedMonth.monthLabel,
        actor: currentUser ?? ADMIN_MEMBER,
        adminKey,
        notes,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast('success', `Đã lưu ghi chú cho ${selectedMonth.monthLabel}.`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleToggleLock = async (locked: boolean) => {
    if (!selectedMonth || !isAdminUnlocked) return;
    try {
      const res = await toggleMonthLock({
        monthLabel: selectedMonth.monthLabel,
        actor: currentUser ?? ADMIN_MEMBER,
        locked,
        adminKey,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      showToast(
        'success',
        locked
          ? `Đã khóa sổ ${selectedMonth.monthLabel}.`
          : `Đã mở khóa sổ ${selectedMonth.monthLabel}.`,
      );
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleCreateMonth = async (
    monthLabel: string,
    bills: BillsInput,
    dateRange: { dateRangeStart: string; dateRangeEnd: string },
  ) => {
    if (!isAdminUnlocked) return;
    try {
      const res = await createNewMonth({
        monthLabel,
        dateRangeStart: dateRange.dateRangeStart,
        dateRangeEnd: dateRange.dateRangeEnd,
        actor: currentUser ?? ADMIN_MEMBER,
        adminKey,
        ...bills,
      });
      applyUpdatedMonth(res.month, { auditLogs: res.auditLogs });
      setSelectedMonthLabel(res.month.monthLabel);
      showToast('success', `Đã tạo ${res.month.monthLabel} thành công.`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleResetDemo = () => {
    const fresh = resetMockDb();
    setDb(fresh);
    setSelectedMonthLabel(fresh.months[0]?.monthLabel ?? '');
    setDraftBills(null);
    showToast('success', 'Đã khôi phục dữ liệu mẫu Tháng 12/2026.');
  };

  const existingMonthLabels = useMemo(
    () => sortedMonths.map((m) => m.monthLabel),
    [sortedMonths],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header
        isLiveSync={liveSync}
        months={sortedMonths}
        selectedMonth={selectedMonth}
        onSelectMonth={(lbl) => {
          setDraftBills(null);
          setSelectedMonthLabel(lbl);
        }}
        currentUser={currentUser}
        onOpenUserSelect={() => setIsUserModalOpen(true)}
        isAdminUnlocked={isAdminUnlocked}
        onOpenAdminUnlock={() => setIsAdminUnlockOpen(true)}
        onLockAdmin={handleLockAdmin}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        isRefreshing={refreshing}
        onRefresh={() => void loadData({ isRefresh: true })}
        onResetDemo={!liveSync ? handleResetDemo : undefined}
      />

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:py-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
            <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
              Đang tải dữ liệu Phòng 1204...
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900/60 dark:bg-rose-950/40">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
            <h2 className="mt-2 text-base font-bold text-rose-800 dark:text-rose-200">
              Không thể tải dữ liệu
            </h2>
            <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Thử lại
            </button>
          </div>
        ) : selectedMonth && displayMonth && computedMonth && db ? (
          <>
            {/* Quick prompt when Khang is selected but Admin is still locked */}
            {currentUser === ADMIN_MEMBER && !isAdminUnlocked && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Bạn đang chọn tài khoản Quản lý (<strong>Khang</strong>). Mở khóa bằng mã{' '}
                    <code className="rounded bg-amber-200/70 px-1 py-0.5 dark:bg-amber-900/60">
                      ADMIN_KEY
                    </code>{' '}
                    để tạo tháng mới, sửa hóa đơn, xác nhận chuyển khoản, khóa sổ và xem Audit Log.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAdminUnlockOpen(true)}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                >
                  Mở khóa ngay
                </button>
              </div>
            )}

            {/* Personal Summary Card + KPIs */}
            {currentUser && (
              <MemberSummaryCard
                month={displayMonth}
                computed={computedMonth}
                currentUser={currentUser}
                onOpenDatePicker={() => setIsDatePickerOpen(true)}
                onTogglePayment={handleToggleOwnPayment}
                isSubmittingPayment={busyMember === currentUser}
              />
            )}

            {/* Admin Notes Callout (automatically hidden when both general & personal notes are empty) */}
            {currentUser && (
              <AdminNotesCard month={selectedMonth} currentUser={currentUser} />
            )}

            {/* Admin Panel (when unlocked) */}
            {isAdminUnlocked && (
              <AdminPanel
                month={selectedMonth}
                onDraftBillsChange={setDraftBills}
                onSaveBills={handleSaveBills}
                onSaveDateRange={handleSaveDateRange}
                onSaveNotes={handleSaveNotes}
                onToggleLock={handleToggleLock}
                onOpenCreateMonth={() => setIsCreateMonthOpen(true)}
              />
            )}

            {/* Main Room Expense Table */}
            <ExpenseTable
              month={displayMonth}
              computed={computedMonth}
              currentUser={currentUser ?? 'Luân'}
              isAdminUnlocked={isAdminUnlocked}
              isDraftPreview={Boolean(draftBills)}
              busyMember={busyMember}
              onOpenDatePicker={() => setIsDatePickerOpen(true)}
              onToggleOwnPayment={handleToggleOwnPayment}
              onAdminConfirmPayment={handleAdminConfirmPayment}
            />

            {/* Drinking Water Management Panel (interactive for Minh & Trọng, transparent log for others) */}
            {currentUser && (
              <WaterManagementPanel
                month={selectedMonth}
                waterLogs={db.waterLogs}
                currentUser={currentUser}
                onAddWater={handleAddWater}
                onDeleteWater={handleDeleteWater}
              />
            )}

            {/* Audit Log (Unlocked Admin only) */}
            {isAdminUnlocked && (
              <AuditLogPanel
                logs={db.auditLogs}
                monthLabels={existingMonthLabels}
                currentMonthLabel={selectedMonth.monthLabel}
              />
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-10">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Chưa có dữ liệu tháng nào
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500 dark:text-slate-400">
              Bạn có thể chạy hàm <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">initSheets()</code> trong Google Apps Script để nạp sẵn dữ liệu mẫu <strong>Tháng 12/2026</strong>, hoặc tạo tháng mới trực tiếp ngay tại đây.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {isAdminUnlocked ? (
                <button
                  type="button"
                  onClick={() => setIsCreateMonthOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
                >
                  <CalendarPlus className="h-4 w-4" />
                  <span>+ Tạo tháng mới</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAdminUnlockOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Mở khóa quản lý để tạo tháng</span>
                </button>
              )}

              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadData({ isRefresh: true })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-400 hover:text-teal-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Làm mới dữ liệu</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <UserSelectModal
        isOpen={isUserModalOpen}
        currentUser={currentUser}
        onSelect={handleSelectUser}
        onClose={currentUser ? () => setIsUserModalOpen(false) : undefined}
      />

      <AdminUnlockModal
        isOpen={isAdminUnlockOpen}
        onClose={() => setIsAdminUnlockOpen(false)}
        onVerify={handleVerifyAdmin}
      />

      {selectedMonth && currentUser && db && (
        <AbsentDatePickerModal
          isOpen={isDatePickerOpen}
          month={selectedMonth}
          memberName={currentUser}
          waterLogs={db.waterLogs}
          onClose={() => setIsDatePickerOpen(false)}
          onSave={handleSaveAbsentDays}
        />
      )}

      <CreateMonthModal
        isOpen={isCreateMonthOpen}
        existingMonthLabels={existingMonthLabels}
        latestMonthLabel={sortedMonths[0]?.monthLabel ?? ''}
        onClose={() => setIsCreateMonthOpen(false)}
        onCreate={handleCreateMonth}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-600 text-white dark:border-emerald-700'
                : 'border-rose-200 bg-rose-600 text-white dark:border-rose-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-0.5 hover:bg-white/20"
              aria-label="Đóng thông báo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
