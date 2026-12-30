import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CalendarRange,
  Check,
  Eraser,
  Loader2,
  Lock,
  LockOpen,
  MessageSquareText,
  ReceiptText,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { createEmptyMemberNotes, MEMBERS } from '../constants/room';
import type {
  BillsInput,
  DateRangeInput,
  MemberName,
  MonthBlock,
  NotesInput,
} from '../types';
import { formatVnd } from '../utils/calculations';
import {
  countDaysInclusive,
  formatIsoToFullVi,
  formatIsoToShortVi,
  isIsoDateInRange,
  parseAbsentRangesText,
} from '../utils/dateUtils';
import { ViDateInput } from './ViDateInput';

interface AdminPanelProps {
  month: MonthBlock;
  onDraftBillsChange: (draft: BillsInput | null) => void;
  onSaveBills: (bills: BillsInput) => Promise<void>;
  onSaveDateRange: (input: DateRangeInput) => Promise<void>;
  onSaveNotes: (notes: NotesInput) => Promise<void>;
  onToggleLock: (locked: boolean) => Promise<void>;
  onOpenCreateMonth: () => void;
}

type AdminTab = 'bills' | 'dateRange' | 'notes';

export function AdminPanel({
  month,
  onDraftBillsChange,
  onSaveBills,
  onSaveDateRange,
  onSaveNotes,
  onToggleLock,
  onOpenCreateMonth,
}: AdminPanelProps) {
  const isLocked = month.status === 'Đã khóa sổ';
  const [activeTab, setActiveTab] = useState<AdminTab>('bills');

  // --- Tab 1: Bills state ---
  const [cleaningFee, setCleaningFee] = useState(String(month.cleaningFee));
  const [electricityWaterFee, setElectricityWaterFee] = useState(
    String(month.electricityWaterFee),
  );
  const [wifiFee, setWifiFee] = useState(String(month.wifiFee));
  const [waterUnitPrice, setWaterUnitPrice] = useState(String(month.waterUnitPrice));
  const [defaultDays, setDefaultDays] = useState(String(month.defaultDays));
  const [defaultWifiDays, setDefaultWifiDays] = useState(String(month.defaultWifiDays));
  const [savingBills, setSavingBills] = useState(false);
  const [billsError, setBillsError] = useState<string | null>(null);

  // --- Tab 2: Date Range state ---
  const [rangeStart, setRangeStart] = useState(month.dateRangeStart);
  const [rangeEnd, setRangeEnd] = useState(month.dateRangeEnd);
  const [applyRangeAsDefaultDays, setApplyRangeAsDefaultDays] = useState(false);
  const [showPruneConfirm, setShowPruneConfirm] = useState(false);
  const [savingRange, setSavingRange] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  // --- Tab 3: Notes state ---
  const [monthNote, setMonthNote] = useState(month.monthNote || '');
  const [memberNotes, setMemberNotes] = useState<Record<MemberName, string>>(() => ({
    ...createEmptyMemberNotes(),
    ...month.memberNotes,
  }));
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  // --- Lock toggle ---
  const [togglingLock, setTogglingLock] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  // Sync bills whenever month updates
  useEffect(() => {
    setCleaningFee(String(month.cleaningFee));
    setElectricityWaterFee(String(month.electricityWaterFee));
    setWifiFee(String(month.wifiFee));
    setWaterUnitPrice(String(month.waterUnitPrice));
    setDefaultDays(String(month.defaultDays));
    setDefaultWifiDays(String(month.defaultWifiDays));
    setBillsError(null);
    onDraftBillsChange(null);
  }, [
    month.monthLabel,
    month.cleaningFee,
    month.electricityWaterFee,
    month.wifiFee,
    month.waterUnitPrice,
    month.defaultDays,
    month.defaultWifiDays,
    onDraftBillsChange,
  ]);

  // Sync date range whenever month updates
  useEffect(() => {
    setRangeStart(month.dateRangeStart);
    setRangeEnd(month.dateRangeEnd);
    setApplyRangeAsDefaultDays(false);
    setShowPruneConfirm(false);
    setRangeError(null);
  }, [month.monthLabel, month.dateRangeStart, month.dateRangeEnd]);

  // Sync notes whenever month updates
  useEffect(() => {
    setMonthNote(month.monthNote || '');
    setMemberNotes({
      ...createEmptyMemberNotes(),
      ...month.memberNotes,
    });
    setNotesError(null);
  }, [month.monthLabel, month.monthNote, month.memberNotes]);

  // --- Derived bills state ---
  const parsedBills: BillsInput = {
    cleaningFee: Math.max(0, Number(cleaningFee) || 0),
    electricityWaterFee: Math.max(0, Number(electricityWaterFee) || 0),
    wifiFee: Math.max(0, Number(wifiFee) || 0),
    waterUnitPrice: Math.max(0, Number(waterUnitPrice) || 0),
    defaultDays: Math.max(1, Math.round(Number(defaultDays) || month.defaultDays)),
    defaultWifiDays: Math.max(
      1,
      Math.round(Number(defaultWifiDays) || month.defaultWifiDays),
    ),
  };

  const isBillsDirty =
    parsedBills.cleaningFee !== month.cleaningFee ||
    parsedBills.electricityWaterFee !== month.electricityWaterFee ||
    parsedBills.wifiFee !== month.wifiFee ||
    parsedBills.waterUnitPrice !== month.waterUnitPrice ||
    parsedBills.defaultDays !== month.defaultDays ||
    parsedBills.defaultWifiDays !== month.defaultWifiDays;

  useEffect(() => {
    if (isBillsDirty && !isLocked) {
      onDraftBillsChange(parsedBills);
    } else {
      onDraftBillsChange(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cleaningFee,
    electricityWaterFee,
    wifiFee,
    waterUnitPrice,
    defaultDays,
    defaultWifiDays,
    isBillsDirty,
    isLocked,
  ]);

  // --- Derived date range state ---
  const rangeTotalDays = countDaysInclusive(rangeStart, rangeEnd);
  const isRangeInvalid = !rangeStart || !rangeEnd || rangeTotalDays <= 0;
  const isRangeDirty =
    rangeStart !== month.dateRangeStart ||
    rangeEnd !== month.dateRangeEnd ||
    (applyRangeAsDefaultDays && rangeTotalDays > 0 && rangeTotalDays !== month.defaultDays);

  // Detect any members whose existing absent dates fall outside [rangeStart, rangeEnd]
  const affectedMembers = useMemo(() => {
    if (isRangeInvalid) return [];
    const list: { member: MemberName; outOfRangeDates: string[] }[] = [];
    for (const m of month.members) {
      if (!m.absentDatesText.trim()) continue;
      const existing = parseAbsentRangesText(m.absentDatesText, month.monthLabel, {
        dateRangeStart: month.dateRangeStart,
        dateRangeEnd: month.dateRangeEnd,
      });
      const out = existing.filter((d) => !isIsoDateInRange(d, rangeStart, rangeEnd));
      if (out.length > 0) {
        list.push({ member: m.name, outOfRangeDates: out });
      }
    }
    return list;
  }, [month.members, month.monthLabel, month.dateRangeStart, month.dateRangeEnd, rangeStart, rangeEnd, isRangeInvalid]);

  // --- Derived notes state ---
  const isNotesDirty = useMemo(() => {
    if (monthNote.trim() !== (month.monthNote || '').trim()) return true;
    for (const m of MEMBERS) {
      if ((memberNotes[m] || '').trim() !== (month.memberNotes[m] || '').trim()) {
        return true;
      }
    }
    return false;
  }, [monthNote, memberNotes, month.monthNote, month.memberNotes]);

  const activeNotesCount = useMemo(() => {
    let count = (month.monthNote || '').trim() ? 1 : 0;
    for (const m of MEMBERS) {
      if ((month.memberNotes[m] || '').trim()) count++;
    }
    return count;
  }, [month.monthNote, month.memberNotes]);

  // --- Handlers ---
  const handleResetBills = () => {
    setCleaningFee(String(month.cleaningFee));
    setElectricityWaterFee(String(month.electricityWaterFee));
    setWifiFee(String(month.wifiFee));
    setWaterUnitPrice(String(month.waterUnitPrice));
    setDefaultDays(String(month.defaultDays));
    setDefaultWifiDays(String(month.defaultWifiDays));
    setBillsError(null);
    onDraftBillsChange(null);
  };

  const handleSubmitBills = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setSavingBills(true);
    setBillsError(null);
    try {
      await onSaveBills(parsedBills);
      onDraftBillsChange(null);
    } catch (err) {
      setBillsError(err instanceof Error ? err.message : 'Không thể lưu hóa đơn.');
    } finally {
      setSavingBills(false);
    }
  };

  const executeSaveDateRange = async (pruneOutOfRange: boolean) => {
    if (isLocked || isRangeInvalid) return;
    setSavingRange(true);
    setRangeError(null);
    try {
      await onSaveDateRange({
        dateRangeStart: rangeStart,
        dateRangeEnd: rangeEnd,
        pruneOutOfRange,
        applyAsDefaultDays: applyRangeAsDefaultDays,
      });
      setShowPruneConfirm(false);
      setApplyRangeAsDefaultDays(false);
    } catch (err) {
      setRangeError(err instanceof Error ? err.message : 'Không thể lưu giới hạn ngày.');
    } finally {
      setSavingRange(false);
    }
  };

  const handleSubmitDateRange = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked || isRangeInvalid) return;
    if (affectedMembers.length > 0) {
      setShowPruneConfirm(true);
      return;
    }
    await executeSaveDateRange(false);
  };

  const handleSubmitNotes = async (e: FormEvent) => {
    e.preventDefault();
    setSavingNotes(true);
    setNotesError(null);
    try {
      await onSaveNotes({
        monthNote: monthNote.trim(),
        memberNotes,
      });
    } catch (err) {
      setNotesError(err instanceof Error ? err.message : 'Không thể lưu ghi chú.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleLockClick = async () => {
    setTogglingLock(true);
    setLockError(null);
    try {
      await onToggleLock(!isLocked);
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Không thể đổi trạng thái khóa sổ.');
    } finally {
      setTogglingLock(false);
    }
  };

  return (
    <section className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50/70 via-white to-white shadow-xs dark:border-amber-800/70 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900">
      {/* Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/80 px-4 py-3.5 dark:border-amber-900/50 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Bảng điều khiển Quản lý (Khang)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hóa đơn, giới hạn lịch ngày vắng, ghi chú tháng, khóa sổ và tạo tháng mới
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCreateMonth}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>+ Tạo tháng mới</span>
          </button>

          <button
            type="button"
            disabled={togglingLock}
            onClick={handleLockClick}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-60 ${
              isLocked
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200'
            }`}
          >
            {togglingLock ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isLocked ? (
              <LockOpen className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            <span>{isLocked ? 'Mở khóa sổ tháng này' : 'Khóa sổ (Chốt tháng)'}</span>
          </button>
        </div>
      </div>

      {lockError && (
        <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300 sm:mx-5">
          {lockError}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-900/60 sm:px-5">
        <button
          type="button"
          onClick={() => setActiveTab('bills')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === 'bills'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <ReceiptText className="h-3.5 w-3.5" />
          <span>Hóa đơn tháng</span>
          {isBillsDirty && (
            <span className="h-2 w-2 rounded-full bg-white ring-2 ring-amber-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dateRange')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === 'dateRange'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <CalendarRange className="h-3.5 w-3.5" />
          <span>Giới hạn Date Picker ngày vắng</span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] ${
              activeTab === 'dateRange'
                ? 'bg-amber-700/80 text-amber-50'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {formatIsoToShortVi(month.dateRangeStart)}–{formatIsoToShortVi(month.dateRangeEnd)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === 'notes'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span>Ghi chú tháng</span>
          {activeNotesCount > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                activeTab === 'notes'
                  ? 'bg-amber-700/80 text-amber-50'
                  : 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300'
              }`}
            >
              {activeNotesCount}
            </span>
          )}
        </button>
      </div>

      {/* ================================================================ */}
      {/* TAB 1: BILLS INPUTS                                              */}
      {/* ================================================================ */}
      {activeTab === 'bills' && (
        <form onSubmit={handleSubmitBills} className="p-4 sm:p-5">
          {isLocked && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {month.monthLabel} đang khóa sổ — không thể sửa hóa đơn (vẫn giữ quyền xác nhận chuyển khoản và cập nhật ghi chú).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tiền điện, nước (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={electricityWaterFee}
                onChange={(e) => setElectricityWaterFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                Hiển thị: {formatVnd(parsedBills.electricityWaterFee)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tiền Wifi (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={wifiFee}
                onChange={(e) => setWifiFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                Hiển thị: {formatVnd(parsedBills.wifiFee)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tiền vệ sinh (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={cleaningFee}
                onChange={(e) => setCleaningFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                Hiển thị: {formatVnd(parsedBills.cleaningFee)} (trừ cố định ở Khang)
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Đơn giá nước / bình (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={waterUnitPrice}
                onChange={(e) => setWaterUnitPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                Mỗi người không lấy trả: {formatVnd(parsedBills.waterUnitPrice / 5)} / bình
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Số ngày ở mặc định
              </label>
              <input
                type="number"
                min="1"
                max="62"
                disabled={isLocked}
                value={defaultDays}
                onChange={(e) => setDefaultDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Số ngày Wifi mặc định
              </label>
              <input
                type="number"
                min="1"
                max="31"
                disabled={isLocked}
                value={defaultWifiDays}
                onChange={(e) => setDefaultWifiDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/50"
              />
            </div>
          </div>

          {billsError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {billsError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chỉ ghi vào ô Input, tuyệt đối giữ nguyên công thức trên Google Sheets.
            </p>
            <div className="flex items-center gap-2">
              {isBillsDirty && !isLocked && (
                <button
                  type="button"
                  onClick={handleResetBills}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={isLocked || !isBillsDirty || savingBills}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingBills ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Lưu hóa đơn</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================================================================ */}
      {/* TAB 2: DATE PICKER RANGE LIMITS                                  */}
      {/* ================================================================ */}
      {activeTab === 'dateRange' && (
        <form onSubmit={handleSubmitDateRange} className="p-4 sm:p-5">
          {isLocked && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {month.monthLabel} đang khóa sổ — hãy mở khóa trước khi thay đổi giới hạn Date Picker.
              </span>
            </div>
          )}

          <p className="text-xs text-slate-600 dark:text-slate-400">
            Giới hạn khoảng ngày thành viên được phép chọn vắng cho <strong>{month.monthLabel}</strong> (hỗ trợ cả chu kỳ vắt qua 2 tháng dương lịch như <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">26/11 → 25/12</code> hoặc <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">01/12 → 02/01</code>). Không áp dụng cho ngày lấy nước uống.
          </p>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Từ ngày (Ngày bắt đầu chu kỳ — dd/mm/yyyy)
              </label>
              <div className="mt-1">
                <ViDateInput
                  disabled={isLocked}
                  value={rangeStart}
                  onChange={(nextIso) => {
                    setRangeStart(nextIso);
                    setShowPruneConfirm(false);
                    setRangeError(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Đến ngày (Ngày kết thúc chu kỳ — dd/mm/yyyy)
              </label>
              <div className="mt-1">
                <ViDateInput
                  disabled={isLocked}
                  value={rangeEnd}
                  onChange={(nextIso) => {
                    setRangeEnd(nextIso);
                    setShowPruneConfirm(false);
                    setRangeError(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Summary bar + quick apply as defaultDays */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="text-xs text-slate-700 dark:text-slate-200">
              {isRangeInvalid ? (
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.
                </span>
              ) : (
                <>
                  Tổng số ngày trong khoảng:{' '}
                  <strong className="text-sm text-teal-700 dark:text-teal-300">
                    {rangeTotalDays} ngày
                  </strong>{' '}
                  <span className="text-slate-400">
                    ({formatIsoToFullVi(rangeStart)} – {formatIsoToFullVi(rangeEnd)} · hiện tại mặc định: {month.defaultDays} ngày)
                  </span>
                </>
              )}
            </div>

            {!isRangeInvalid && !isLocked && (
              <button
                type="button"
                onClick={() => {
                  const next = !applyRangeAsDefaultDays;
                  setApplyRangeAsDefaultDays(next);
                  if (next) {
                    setDefaultDays(String(rangeTotalDays));
                  } else {
                    setDefaultDays(String(month.defaultDays));
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  applyRangeAsDefaultDays
                    ? 'bg-teal-600 text-white'
                    : 'border border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-200'
                }`}
              >
                {applyRangeAsDefaultDays && <Check className="h-3.5 w-3.5" />}
                <span>Áp dụng làm Số ngày ở mặc định ({rangeTotalDays} ngày)</span>
              </button>
            )}
          </div>

          {/* Affected members warning */}
          {affectedMembers.length > 0 && !isRangeInvalid && (
            <div className="mt-3.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="flex-1">
                  <p className="font-bold">
                    Cảnh báo: {affectedMembers.length} thành viên có ngày vắng nằm ngoài phạm vi mới
                  </p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                    {affectedMembers.map((item) => (
                      <li key={item.member}>
                        <strong>{item.member}:</strong>{' '}
                        {item.outOfRangeDates.map(formatIsoToShortVi).join(', ')}
                      </li>
                    ))}
                  </ul>

                  {showPruneConfirm && !isLocked && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-amber-200 pt-2.5 dark:border-amber-800/60">
                      <button
                        type="button"
                        disabled={savingRange}
                        onClick={() => void executeSaveDateRange(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {savingRange && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Tự động loại bỏ các ngày ngoài giới hạn & Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPruneConfirm(false)}
                        className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        Hủy thao tác
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {rangeError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {rangeError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mọi ngày ngoài khoảng sẽ bị vô hiệu hóa trên Date Picker và chặn ở phía server.
            </p>
            <div className="flex items-center gap-2">
              {isRangeDirty && !isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    setRangeStart(month.dateRangeStart);
                    setRangeEnd(month.dateRangeEnd);
                    setApplyRangeAsDefaultDays(false);
                    setShowPruneConfirm(false);
                    setRangeError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={isLocked || isRangeInvalid || !isRangeDirty || savingRange}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingRange ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Lưu giới hạn ngày</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================================================================ */}
      {/* TAB 3: ADMIN NOTES (ALLOWED EVEN WHEN LOCKED!)                   */}
      {/* ================================================================ */}
      {activeTab === 'notes' && (
        <form onSubmit={handleSubmitNotes} className="p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Khung ghi chú chỉ tự hiện ở chế độ xem của thành viên khi có nội dung (tự ẩn hoàn toàn khi trống).
            </span>
            {isLocked && (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                Vẫn cập nhật được khi đã khóa sổ
              </span>
            )}
          </div>

          {/* Month-wide note */}
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ghi chú chung tháng (hiển thị với cả 7 thành viên)
              </label>
              {monthNote.trim() && (
                <button
                  type="button"
                  onClick={() => setMonthNote('')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                >
                  <Eraser className="h-3 w-3" />
                  Xóa
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={monthNote}
              onChange={(e) => setMonthNote(e.target.value)}
              placeholder="Ví dụ: Hạn chuyển khoản trước ngày 05 hàng tháng, ghi rõ tên khi CK..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Individual member notes */}
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Ghi chú riêng cho từng thành viên (chỉ người đó nhìn thấy trong khung cá nhân)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MEMBERS.map((member) => {
                const val = memberNotes[member] || '';
                return (
                  <div
                    key={member}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                        <span>{member}</span>
                        {val.trim() && (
                          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                        )}
                      </label>
                      {val.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setMemberNotes((prev) => ({ ...prev, [member]: '' }))
                          }
                          className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={val}
                      onChange={(e) =>
                        setMemberNotes((prev) => ({
                          ...prev,
                          [member]: e.target.value,
                        }))
                      }
                      placeholder={`Ghi chú riêng cho ${member} (để trống để ẩn)...`}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {notesError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {notesError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hỗ trợ xuống dòng · Tự đồng bộ khi sửa trực tiếp trên Google Sheets.
            </p>
            <div className="flex items-center gap-2">
              {isNotesDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setMonthNote(month.monthNote || '');
                    setMemberNotes({
                      ...createEmptyMemberNotes(),
                      ...month.memberNotes,
                    });
                    setNotesError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={!isNotesDirty || savingNotes}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingNotes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Lưu ghi chú</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
