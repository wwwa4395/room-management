import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, X } from 'lucide-react';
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
  // MASTER.md (Trust Blue + Emerald on Dark Slate) defaults to Dark mode
  return true;
}

function getInitialAdminKey(): string {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Đang tải dữ liệu Phòng 1204">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-52 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 lg:col-span-7">
          <div className="h-3 w-36 rounded bg-[var(--color-muted)]" />
          <div className="mt-4 h-9 w-48 rounded bg-[var(--color-muted)]" />
          <div className="mt-5 grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-lg bg-[var(--color-muted)]" />
            ))}
          </div>
        </div>
        <div className="h-52 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 lg:col-span-5">
          <div className="h-3 w-28 rounded bg-[var(--color-muted)]" />
          <div className="mt-3 h-2 w-full rounded-full bg-[var(--color-muted)]" />
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 rounded-lg bg-[var(--color-muted)]" />
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
        <div className="h-14 border-b border-[var(--color-border)] bg-[var(--color-card)] px-5 py-4">
          <div className="h-4 w-44 animate-pulse rounded bg-[var(--color-muted)]" />
        </div>
        <div className="divide-y divide-[var(--color-divider)]">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="flex h-14 animate-pulse items-center justify-between px-5"
            >
              <div className="h-3.5 w-24 rounded bg-[var(--color-muted)]" />
              <div className="h-3.5 w-16 rounded bg-[var(--color-muted)]" />
              <div className="h-3.5 w-20 rounded bg-[var(--color-muted)]" />
              <div className="h-6 w-20 rounded-full bg-[var(--color-muted)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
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
    }, 3600);
  }, []);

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

  const handleSelectUser = (member: MemberName) => {
    setCurrentUser(member);
    localStorage.setItem(USER_STORAGE_KEY, member);
    setIsUserModalOpen(false);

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
    showToast('success', 'Đã mở khóa quyền quản lý.');
  };

  const handleLockAdmin = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAdminKey('');
    setDraftBills(null);
    showToast('success', 'Đã khóa quyền quản lý.');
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
      showToast('success', `Đã lưu ngày ở (${daysStayed} ngày) cho ${currentUser}.`);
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
          ? 'Đã báo chuyển khoản — chờ Khang xác nhận.'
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
          ? `Đã xác nhận thanh toán cho ${member}.`
          : `Đã chuyển ${member} về Chưa đóng.`,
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
    showToast('success', `Đã thêm ${params.bottles} bình (${params.member}).`);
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
      showToast('success', `Đã lưu giới hạn ngày vắng ${selectedMonth.monthLabel}.`);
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
      showToast('success', `Đã lưu ghi chú ${selectedMonth.monthLabel}.`);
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
      showToast('success', `Đã tạo ${res.month.monthLabel}.`);
    } catch (err) {
      handleAdminError(err);
    }
  };

  const handleResetDemo = () => {
    const fresh = resetMockDb();
    setDb(fresh);
    setSelectedMonthLabel(fresh.months[0]?.monthLabel ?? '');
    setDraftBills(null);
    showToast('success', 'Đã khôi phục dữ liệu mẫu.');
  };

  const existingMonthLabels = useMemo(
    () => sortedMonths.map((m) => m.monthLabel),
    [sortedMonths],
  );

  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-foreground)] transition-colors">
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

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {loading ? (
          <LoadingSkeleton />
        ) : loadError ? (
          <div className="rounded-xl border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] p-6 text-center">
            <h2 className="text-sm font-semibold text-[var(--color-destructive)]">
              Không thể tải dữ liệu
            </h2>
            <p className="mt-1 text-xs text-[var(--color-destructive)] opacity-90">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-4 min-h-10 rounded-lg bg-[var(--color-destructive)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              Thử lại
            </button>
          </div>
        ) : selectedMonth && displayMonth && computedMonth && db ? (
          <>
            {/* Compact unlock bar when Khang is selected and Admin is locked */}
            {currentUser === ADMIN_MEMBER && !isAdminUnlocked && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-tint)] px-4 py-2.5 text-xs">
                <span className="text-[var(--color-foreground)]">
                  Đang xem với tên <strong>Khang</strong> — mở khóa bằng{' '}
                  <code className="font-mono">ADMIN_KEY</code> để chỉnh hóa đơn, xác nhận thanh toán và xem Audit Log.
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdminUnlockOpen(true)}
                  className="min-h-8 rounded-md bg-[var(--color-primary)] px-3 py-1 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                >
                  Mở khóa quản lý
                </button>
              </div>
            )}

            {/* Personal Balance + Room Snapshot Bento Row */}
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

            {/* Admin Notes Callout (auto-hidden when empty) */}
            {currentUser && (
              <AdminNotesCard month={selectedMonth} currentUser={currentUser} />
            )}

            {/* Collapsible App Shell Admin Toolbar (when unlocked) */}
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

            {/* Room Expense Ledger (Cards on mobile, Table on desktop) */}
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

            {/* Drinking Water Panel */}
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
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
            <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
              Chưa có dữ liệu tháng nào
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--color-muted-foreground)]">
              Chạy <code className="rounded bg-[var(--color-muted)] px-1 py-0.5 font-mono">initSheets()</code> trên Google Apps Script để nạp Tháng 12/2026 hoặc tạo tháng mới ngay bên dưới.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {isAdminUnlocked ? (
                <button
                  type="button"
                  onClick={() => setIsCreateMonthOpen(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tạo tháng mới</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAdminUnlockOpen(true)}
                  className="min-h-10 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
                >
                  Mở khóa quản lý
                </button>
              )}

              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadData({ isRefresh: true })}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-2 text-xs font-medium text-[var(--color-foreground)] hover:border-[var(--color-secondary)] disabled:opacity-55"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Làm mới</span>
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

      {/* Toast */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed right-4 bottom-4 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg ${
              toast.type === 'success'
                ? 'border-[var(--color-accent-border)] bg-[var(--color-card)] text-[var(--color-foreground)]'
                : 'border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] text-[var(--color-destructive)]'
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                toast.type === 'success'
                  ? 'bg-[var(--color-accent)]'
                  : 'bg-[var(--color-destructive)]'
              }`}
            />
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Đóng thông báo"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
