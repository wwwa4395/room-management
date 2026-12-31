import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Loader2, Lock, LockOpen, Plus } from 'lucide-react';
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

const inputClass =
  'mt-1 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs font-medium text-[var(--color-foreground)] tabular-nums transition disabled:opacity-50 sm:min-h-9';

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
  // App Shell pattern: collapsible so ExpenseTable stays immediately visible above the fold
  const [openTab, setOpenTab] = useState<AdminTab | null>(null);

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

  useEffect(() => {
    setRangeStart(month.dateRangeStart);
    setRangeEnd(month.dateRangeEnd);
    setApplyRangeAsDefaultDays(false);
    setShowPruneConfirm(false);
    setRangeError(null);
  }, [month.monthLabel, month.dateRangeStart, month.dateRangeEnd]);

  useEffect(() => {
    setMonthNote(month.monthNote || '');
    setMemberNotes({
      ...createEmptyMemberNotes(),
      ...month.memberNotes,
    });
    setNotesError(null);
  }, [month.monthLabel, month.monthNote, month.memberNotes]);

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

  const rangeTotalDays = countDaysInclusive(rangeStart, rangeEnd);
  const isRangeInvalid = !rangeStart || !rangeEnd || rangeTotalDays <= 0;
  const isRangeDirty =
    rangeStart !== month.dateRangeStart ||
    rangeEnd !== month.dateRangeEnd ||
    (applyRangeAsDefaultDays && rangeTotalDays > 0 && rangeTotalDays !== month.defaultDays);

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
  }, [
    month.members,
    month.monthLabel,
    month.dateRangeStart,
    month.dateRangeEnd,
    rangeStart,
    rangeEnd,
    isRangeInvalid,
  ]);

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

  const toggleTab = (tab: AdminTab) => {
    setOpenTab((prev) => (prev === tab ? null : tab));
  };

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
    <section className="overflow-hidden rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-card)]">
      {/* Compact 1-Row App Shell Admin Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
            Quản lý
          </span>

          <button
            type="button"
            onClick={() => toggleTab('bills')}
            aria-expanded={openTab === 'bills'}
            className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-8 ${
              openTab === 'bills'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:border-[var(--color-secondary)]'
            }`}
          >
            <span>Hóa đơn</span>
            {isBillsDirty && (
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
            )}
            <ChevronDown
              className={`h-3 w-3 transition-transform ${openTab === 'bills' ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => toggleTab('dateRange')}
            aria-expanded={openTab === 'dateRange'}
            className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition sm:min-h-8 ${
              openTab === 'dateRange'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:border-[var(--color-secondary)]'
            }`}
          >
            <span>Giới hạn ngày</span>
            <span className="hidden text-[11px] opacity-75 sm:inline">
              ({formatIsoToShortVi(month.dateRangeStart)}–{formatIsoToShortVi(month.dateRangeEnd)})
            </span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${openTab === 'dateRange' ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => toggleTab('notes')}
            aria-expanded={openTab === 'notes'}
            className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition sm:min-h-8 ${
              openTab === 'notes'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:border-[var(--color-secondary)]'
            }`}
          >
            <span>Ghi chú</span>
            {activeNotesCount > 0 && (
              <span
                className={`rounded px-1 text-[10px] font-semibold ${
                  openTab === 'notes'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--color-accent-tint)] text-[#047857] dark:text-[#34D399]'
                }`}
              >
                {activeNotesCount}
              </span>
            )}
            <ChevronDown
              className={`h-3 w-3 transition-transform ${openTab === 'notes' ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCreateMonth}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tạo tháng mới</span>
          </button>

          <button
            type="button"
            disabled={togglingLock}
            onClick={handleLockClick}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-55 sm:min-h-8 ${
              isLocked
                ? 'border-[var(--color-accent-border)] bg-[var(--color-accent-tint)] text-[#047857] dark:text-[#34D399]'
                : 'border-[var(--color-border)] bg-transparent text-[var(--color-foreground)] hover:border-[var(--color-destructive-border)] hover:text-[var(--color-destructive)]'
            }`}
          >
            {togglingLock ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : isLocked ? (
              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isLocked ? 'Mở khóa sổ' : 'Khóa sổ'}</span>
          </button>
        </div>
      </div>

      {lockError && (
        <div className="mx-4 mb-3 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)] sm:mx-5">
          {lockError}
        </div>
      )}

      {/* TAB 1: BILLS */}
      {openTab === 'bills' && (
        <form
          onSubmit={handleSubmitBills}
          className="border-t border-[var(--color-border)] p-4 sm:p-5"
        >
          {isLocked && (
            <div className="mb-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs text-[var(--color-muted-foreground)]">
              Tháng đang khóa sổ — mở khóa để sửa hóa đơn (vẫn xác nhận chuyển khoản và sửa ghi chú được).
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Tiền điện, nước (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={electricityWaterFee}
                onChange={(e) => setElectricityWaterFee(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(parsedBills.electricityWaterFee)}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Tiền Wifi (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={wifiFee}
                onChange={(e) => setWifiFee(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(parsedBills.wifiFee)}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Tiền vệ sinh (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={cleaningFee}
                onChange={(e) => setCleaningFee(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(parsedBills.cleaningFee)} (Khang ứng)
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Đơn giá nước / bình (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={isLocked}
                value={waterUnitPrice}
                onChange={(e) => setWaterUnitPrice(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                {formatVnd(parsedBills.waterUnitPrice / 5)} / bình / người
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Số ngày ở mặc định
              </label>
              <input
                type="number"
                min="1"
                max="62"
                disabled={isLocked}
                value={defaultDays}
                onChange={(e) => setDefaultDays(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Số ngày Wifi mặc định
              </label>
              <input
                type="number"
                min="1"
                max="31"
                disabled={isLocked}
                value={defaultWifiDays}
                onChange={(e) => setDefaultWifiDays(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {billsError && (
            <div className="mt-3 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
              {billsError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3.5">
            <span className="text-[11px] text-[var(--color-muted-foreground)]">
              Chỉ ghi vào ô Input, giữ nguyên công thức trên Google Sheets.
            </span>
            <div className="flex items-center gap-2">
              {isBillsDirty && !isLocked && (
                <button
                  type="button"
                  onClick={handleResetBills}
                  className="min-h-9 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                >
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={isLocked || !isBillsDirty || savingBills}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {savingBills && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Lưu hóa đơn</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: DATE RANGE */}
      {openTab === 'dateRange' && (
        <form
          onSubmit={handleSubmitDateRange}
          className="border-t border-[var(--color-border)] p-4 sm:p-5"
        >
          {isLocked && (
            <div className="mb-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs text-[var(--color-muted-foreground)]">
              Tháng đang khóa sổ — mở khóa để thay đổi giới hạn Date Picker.
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Từ ngày (dd/mm/yyyy)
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
                  className="min-h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs font-medium text-[var(--color-foreground)] disabled:opacity-50 sm:min-h-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Đến ngày (dd/mm/yyyy)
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
                  className="min-h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs font-medium text-[var(--color-foreground)] disabled:opacity-50 sm:min-h-9"
                />
              </div>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3.5 py-2.5 text-xs tabular-nums">
            {isRangeInvalid ? (
              <span className="font-medium text-[var(--color-destructive)]">
                Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.
              </span>
            ) : (
              <span className="text-[var(--color-muted-foreground)]">
                Chu kỳ:{' '}
                <strong className="font-semibold text-[var(--color-foreground)]">
                  {rangeTotalDays} ngày
                </strong>{' '}
                ({formatIsoToFullVi(rangeStart)} – {formatIsoToFullVi(rangeEnd)})
              </span>
            )}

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
                className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  applyRangeAsDefaultDays
                    ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                    : 'border border-[var(--color-accent-border)] bg-[var(--color-accent-tint)] text-[#047857] dark:text-[#34D399]'
                }`}
              >
                {applyRangeAsDefaultDays && <Check className="h-3 w-3" aria-hidden="true" />}
                <span>Áp dụng làm Số ngày ở mặc định ({rangeTotalDays})</span>
              </button>
            )}
          </div>

          {affectedMembers.length > 0 && !isRangeInvalid && (
            <div className="mt-3.5 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-tint)] p-3.5 text-xs text-[var(--color-warning)]">
              <p className="font-semibold">
                {affectedMembers.length} thành viên có ngày vắng nằm ngoài phạm vi mới:
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 tabular-nums">
                {affectedMembers.map((item) => (
                  <li key={item.member}>
                    <strong>{item.member}:</strong>{' '}
                    {item.outOfRangeDates.map(formatIsoToShortVi).join(', ')}
                  </li>
                ))}
              </ul>

              {showPruneConfirm && !isLocked && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--color-warning-border)] pt-2.5">
                  <button
                    type="button"
                    disabled={savingRange}
                    onClick={() => void executeSaveDateRange(true)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[var(--color-destructive)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-55"
                  >
                    {savingRange && <Loader2 className="h-3 w-3 animate-spin" />}
                    Tự động loại bỏ các ngày ngoài giới hạn & Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPruneConfirm(false)}
                    className="min-h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)]"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>
          )}

          {rangeError && (
            <div className="mt-3 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
              {rangeError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3.5">
            <span className="text-[11px] text-[var(--color-muted-foreground)]">
              Hỗ trợ chu kỳ vắt qua 2 tháng. Không áp dụng cho ngày lấy nước uống.
            </span>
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
                  className="min-h-9 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                >
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={isLocked || isRangeInvalid || !isRangeDirty || savingRange}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {savingRange && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Lưu giới hạn</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: NOTES (ALLOWED EVEN WHEN LOCKED) */}
      {openTab === 'notes' && (
        <form
          onSubmit={handleSubmitNotes}
          className="border-t border-[var(--color-border)] p-4 sm:p-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Ghi chú chung tháng (hiển thị với cả 7 thành viên)
              </label>
              {monthNote.trim() && (
                <button
                  type="button"
                  onClick={() => setMonthNote('')}
                  className="text-[11px] text-[var(--color-muted-foreground)] hover:text-[var(--color-destructive)]"
                >
                  Xóa
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={monthNote}
              onChange={(e) => setMonthNote(e.target.value)}
              placeholder="Để trống để ẩn..."
              className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs text-[var(--color-foreground)]"
            />
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-medium text-[var(--color-muted-foreground)]">
              Ghi chú riêng từng thành viên
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MEMBERS.map((member) => {
                const val = memberNotes[member] || '';
                return (
                  <div
                    key={member}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/50 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--color-foreground)]">
                        {member}
                      </span>
                      {val.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setMemberNotes((prev) => ({ ...prev, [member]: '' }))
                          }
                          className="text-[11px] text-[var(--color-muted-foreground)] hover:text-[var(--color-destructive)]"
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
                      placeholder={`Ghi chú cho ${member}...`}
                      className="mt-1.5 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs text-[var(--color-foreground)]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {notesError && (
            <div className="mt-3 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
              {notesError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3.5">
            <span className="text-[11px] text-[var(--color-muted-foreground)]">
              Tự ẩn với thành viên nếu để trống · Cập nhật được cả khi đã khóa sổ.
            </span>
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
                  className="min-h-9 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                >
                  Hoàn tác
                </button>
              )}
              <button
                type="submit"
                disabled={!isNotesDirty || savingNotes}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {savingNotes && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Lưu ghi chú</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
