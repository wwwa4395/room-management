import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import type { MemberName, MonthBlock, WaterEntry } from '../types';
import { computeMonth, formatVnd } from '../utils/calculations';
import {
  buildMonthCalendarGrid,
  countDaysInclusive,
  expandDateRange,
  formatAbsentRanges,
  formatIsoToFullVi,
  formatIsoToShortVi,
  getCalendarMonthsInRange,
  groupConsecutiveDates,
  isIsoDateInRange,
  normalizeDates,
  pad2,
  parseAbsentRangesText,
  parseIsoDate,
  parseMonthLabel,
  toIsoDate,
} from '../utils/dateUtils';
import { useModalA11y } from './useModalA11y';

interface AbsentDatePickerModalProps {
  isOpen: boolean;
  month: MonthBlock;
  memberName: MemberName;
  waterLogs: WaterEntry[];
  onClose: () => void;
  onSave: (
    daysStayed: number,
    absentDatesText: string,
    absentDates: string[],
  ) => Promise<void>;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function shiftIsoDay(iso: string, deltaDays: number): string | null {
  const p = parseIsoDate(iso);
  if (!p) return null;
  const d = new Date(p.year, p.month - 1, p.day + deltaDays);
  return toIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function AbsentDatePickerModal({
  isOpen,
  month,
  memberName,
  waterLogs,
  onClose,
  onSave,
}: AbsentDatePickerModalProps) {
  const dialogRef = useModalA11y(isOpen, onClose);
  const memberData = month.members.find((m) => m.name === memberName);
  const rangeStart = month.dateRangeStart;
  const rangeEnd = month.dateRangeEnd;
  const rangeDaysCount = countDaysInclusive(rangeStart, rangeEnd);

  const allowedMonths = useMemo(() => {
    const list = getCalendarMonthsInRange(rangeStart, rangeEnd);
    if (list.length > 0) return list;
    const parsed = parseMonthLabel(month.monthLabel) ?? { month: 12, year: 2026 };
    return [parsed];
  }, [rangeStart, rangeEnd, month.monthLabel]);

  const [activeMonthIdx, setActiveMonthIdx] = useState(0);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState<'single' | 'range'>('single');
  const [rangeStartPick, setRangeStartPick] = useState<string | null>(null);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && memberData) {
      const parsedExisting = parseAbsentRangesText(
        memberData.absentDatesText,
        month.monthLabel,
        { dateRangeStart: rangeStart, dateRangeEnd: rangeEnd },
      ).filter((d) => isIsoDateInRange(d, rangeStart, rangeEnd));

      setSelectedDates(parsedExisting);
      setSelectionMode('single');
      setRangeStartPick(null);
      setHoverDate(null);
      setError(null);

      const labelParsed = parseMonthLabel(month.monthLabel);
      const matchIdx = labelParsed
        ? allowedMonths.findIndex(
            (m) => m.year === labelParsed.year && m.month === labelParsed.month,
          )
        : -1;
      setActiveMonthIdx(matchIdx >= 0 ? matchIdx : 0);
    }
  }, [isOpen, memberData, month.monthLabel, rangeStart, rangeEnd, allowedMonths]);

  const activeCalendarMonth =
    allowedMonths[Math.min(activeMonthIdx, allowedMonths.length - 1)] ?? allowedMonths[0];

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(activeCalendarMonth.year, activeCalendarMonth.month),
    [activeCalendarMonth.year, activeCalendarMonth.month],
  );

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const previewRangeSet = useMemo(() => {
    if (selectionMode !== 'range' || !rangeStartPick || !hoverDate) return new Set<string>();
    if (!isIsoDateInRange(hoverDate, rangeStart, rangeEnd)) return new Set<string>();
    const clamped = expandDateRange(rangeStartPick, hoverDate).filter((d) =>
      isIsoDateInRange(d, rangeStart, rangeEnd),
    );
    return new Set(clamped);
  }, [selectionMode, rangeStartPick, hoverDate, rangeStart, rangeEnd]);

  const rangeGroups = useMemo(() => groupConsecutiveDates(selectedDates), [selectedDates]);
  const formattedRanges = useMemo(() => formatAbsentRanges(selectedDates), [selectedDates]);
  const computedDaysStayed = Math.max(0, month.defaultDays - selectedDates.length);

  const { currentAmount, draftAmount, draftElecWater, currentElecWater } = useMemo(() => {
    const currentComputed = computeMonth(month, waterLogs, { useSheetValues: true });
    const currentRow = currentComputed.rows.find((r) => r.name === memberName);

    const draftMonth: MonthBlock = {
      ...month,
      members: month.members.map((m) =>
        m.name === memberName
          ? {
              ...m,
              daysStayed: computedDaysStayed,
              absentDatesText: formattedRanges,
              sheetComputed: undefined,
            }
          : { ...m, sheetComputed: undefined },
      ),
    };

    const draftComputed = computeMonth(draftMonth, waterLogs, { useSheetValues: false });
    const draftRow = draftComputed.rows.find((r) => r.name === memberName);

    return {
      currentAmount: currentRow?.total ?? 0,
      currentElecWater: currentRow?.electricityWater ?? 0,
      draftAmount: draftRow?.total ?? 0,
      draftElecWater: draftRow?.electricityWater ?? 0,
    };
  }, [month, waterLogs, memberName, computedDaysStayed, formattedRanges]);

  if (!isOpen || !memberData) return null;

  const handleDayClick = (iso: string) => {
    if (!isIsoDateInRange(iso, rangeStart, rangeEnd)) return;

    if (selectionMode === 'single') {
      setSelectedDates((prev) => {
        if (prev.includes(iso)) {
          return prev.filter((d) => d !== iso);
        }
        return normalizeDates([...prev, iso]);
      });
      return;
    }

    if (!rangeStartPick) {
      setRangeStartPick(iso);
    } else {
      const rangeDates = expandDateRange(rangeStartPick, iso).filter((d) =>
        isIsoDateInRange(d, rangeStart, rangeEnd),
      );
      setSelectedDates((prev) => normalizeDates([...prev, ...rangeDates]));
      setRangeStartPick(null);
      setHoverDate(null);
    }
  };

  const removeRangeGroup = (datesToRemove: string[]) => {
    const removeSet = new Set(datesToRemove);
    setSelectedDates((prev) => prev.filter((d) => !removeSet.has(d)));
  };

  const handleSave = async () => {
    const validDates = selectedDates.filter((d) => isIsoDateInRange(d, rangeStart, rangeEnd));
    setSaving(true);
    setError(null);
    try {
      await onSave(
        Math.max(0, month.defaultDays - validDates.length),
        formatAbsentRanges(validDates),
        validDates,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ngày vắng.');
    } finally {
      setSaving(false);
    }
  };

  const hadManualDaysWithoutDates =
    memberData.daysStayed !== month.defaultDays && !memberData.absentDatesText;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="absent-picker-title"
        className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="absent-picker-title"
              className="text-base font-semibold text-[var(--color-foreground)]"
            >
              Chọn ngày vắng — {memberName}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)] tabular-nums">
              Phạm vi: {formatIsoToFullVi(rangeStart)} – {formatIsoToFullVi(rangeEnd)} ({rangeDaysCount} ngày) · MĐ {month.defaultDays} ngày ở
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
            aria-label="Đóng hộp thoại chọn ngày vắng"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {hadManualDaysWithoutDates && selectedDates.length === 0 && (
          <div className="mt-3 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-tint)] px-3 py-2 text-xs text-[var(--color-foreground)] tabular-nums">
            Đang ghi nhận <strong>{memberData.daysStayed}/{month.defaultDays} ngày ở</strong> chưa gắn lịch. Chọn các ngày vắng bên dưới để cập nhật.
          </div>
        )}

        {/* Mode Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] p-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectionMode('single');
                setRangeStartPick(null);
              }}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition ${
                selectionMode === 'single'
                  ? 'bg-[var(--color-card)] text-[var(--color-foreground)]'
                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
              }`}
            >
              Từng ngày
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectionMode('range');
                setRangeStartPick(null);
              }}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition ${
                selectionMode === 'range'
                  ? 'bg-[var(--color-card)] text-[var(--color-foreground)]'
                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
              }`}
            >
              Khoảng ngày
            </button>
          </div>

          {selectedDates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedDates([]);
                setRangeStartPick(null);
              }}
              className="text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-destructive)]"
            >
              Xóa hết ({selectedDates.length})
            </button>
          )}
        </div>

        {selectionMode === 'range' && (
          <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
            {rangeStartPick
              ? `Bắt đầu từ ${formatIsoToShortVi(rangeStartPick)} — chọn ngày kết thúc.`
              : 'Chọn ngày bắt đầu rồi chọn ngày kết thúc (hỗ trợ nhiều đợt).'}
          </p>
        )}

        {/* Calendar Grid */}
        <div className="mt-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)]/60 p-3">
          <div className="mb-2.5 flex items-center justify-between px-0.5">
            <button
              type="button"
              disabled={activeMonthIdx <= 0}
              onClick={() => setActiveMonthIdx((idx) => Math.max(0, idx - 1))}
              className="flex min-h-8 min-w-8 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] transition hover:text-[var(--color-foreground)] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
              Tháng {pad2(activeCalendarMonth.month)}/{activeCalendarMonth.year}
              {allowedMonths.length > 1 && (
                <span className="ml-1.5 font-normal text-[var(--color-muted-foreground)]">
                  ({activeMonthIdx + 1}/{allowedMonths.length})
                </span>
              )}
            </span>

            <button
              type="button"
              disabled={activeMonthIdx >= allowedMonths.length - 1}
              onClick={() =>
                setActiveMonthIdx((idx) => Math.min(allowedMonths.length - 1, idx + 1))
              }
              className="flex min-h-8 min-w-8 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] transition hover:text-[var(--color-foreground)] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Tháng sau"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="py-1 text-[11px] font-medium text-[var(--color-muted-foreground)]"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((iso, idx) => {
              if (!iso) return <div key={`blank-${idx}`} className="h-10 sm:h-9" />;
              const dayNum = parseIsoDate(iso)?.day ?? '';
              const inAllowedRange = isIsoDateInRange(iso, rangeStart, rangeEnd);
              const isSelected = selectedSet.has(iso);
              const isRangeStart = rangeStartPick === iso;
              const isInPreview = previewRangeSet.has(iso);

              const prevIso = shiftIsoDay(iso, -1);
              const nextIso = shiftIsoDay(iso, 1);
              const prevSelected = prevIso ? selectedSet.has(prevIso) : false;
              const nextSelected = nextIso ? selectedSet.has(nextIso) : false;
              const isMiddleOfSelectedSpan = isSelected && prevSelected && nextSelected;

              let btnClass =
                'bg-[var(--color-card)] text-[var(--color-foreground)] border-transparent hover:bg-[var(--calendar-range-tint)] hover:text-[var(--calendar-range-text)]';

              if (!inAllowedRange) {
                btnClass =
                  'bg-transparent text-[var(--color-muted-foreground)]/30 border-transparent cursor-not-allowed';
              } else if (isRangeStart || (isSelected && !isMiddleOfSelectedSpan)) {
                btnClass =
                  'bg-[var(--calendar-selected)] text-[var(--calendar-selected-text)] border-transparent font-semibold';
              } else if (isMiddleOfSelectedSpan) {
                btnClass =
                  'bg-[var(--calendar-range-tint)] text-[var(--calendar-range-text)] border-transparent font-medium';
              } else if (isInPreview) {
                btnClass =
                  'bg-[var(--calendar-range-tint)] text-[var(--calendar-range-text)] border-transparent';
              }

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!inAllowedRange}
                  onClick={() => handleDayClick(iso)}
                  onMouseEnter={() => {
                    if (selectionMode === 'range' && rangeStartPick && inAllowedRange) {
                      setHoverDate(iso);
                    }
                  }}
                  title={
                    inAllowedRange
                      ? formatIsoToFullVi(iso)
                      : `Ngoài giới hạn (${formatIsoToFullVi(rangeStart)} – ${formatIsoToFullVi(rangeEnd)})`
                  }
                  className={`flex h-10 items-center justify-center rounded-md border text-xs tabular-nums transition-colors sm:h-9 ${btnClass}`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Compact Legend */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--color-divider)] pt-2 text-[11px] text-[var(--color-muted-foreground)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[var(--calendar-selected)]" />
              Ngày vắng
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[var(--calendar-range-tint)] ring-1 ring-[var(--calendar-selected)]/40" />
              Khoảng liên tiếp
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-muted-foreground)]/20" />
              Ngoài chu kỳ
            </span>
          </div>
        </div>

        {/* Selected Ranges Summary */}
        <div className="mt-3.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-[var(--color-muted-foreground)]">
              Ngày vắng ({selectedDates.length} ngày)
            </span>
            <span className="font-semibold text-[var(--color-foreground)]">
              Ở {computedDaysStayed}/{month.defaultDays} ngày
            </span>
          </div>

          {rangeGroups.length === 0 ? (
            <p className="mt-1.5 text-xs text-[var(--color-muted-foreground)]">
              Ở đủ {month.defaultDays} ngày (không có ngày vắng).
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rangeGroups.map((group) => (
                <span
                  key={group.label}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--color-accent-border)] bg-[var(--color-accent-tint)] px-2 py-0.5 text-xs font-medium text-[#047857] tabular-nums dark:text-[#34D399]"
                >
                  {group.label}
                  <button
                    type="button"
                    onClick={() => removeRangeGroup(group.dates)}
                    className="rounded p-0.5 hover:opacity-75"
                    aria-label={`Bỏ ${group.label}`}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Draft Estimate Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-2.5 text-xs tabular-nums">
          <span className="text-[var(--color-muted-foreground)]">
            Điện nước: {formatVnd(currentElecWater)} →{' '}
            <strong className="font-semibold text-[var(--color-foreground)]">
              {formatVnd(draftElecWater)}
            </strong>
          </span>
          <span className="text-[var(--color-muted-foreground)]">
            Dự kiến:{' '}
            <strong className="text-sm font-bold text-[#047857] dark:text-[#34D399]">
              {formatVnd(draftAmount)}
            </strong>
            {draftAmount !== currentAmount && (
              <span className="ml-1 text-[11px]">(cũ: {formatVnd(currentAmount)})</span>
            )}
          </span>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
            {error}
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg border border-[var(--color-border)] bg-transparent px-3.5 py-2 text-xs font-medium text-[var(--color-muted-foreground)] transition hover:text-[var(--color-foreground)] sm:min-h-9"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] disabled:opacity-55 sm:min-h-9"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Lưu ({computedDaysStayed} ngày ở)
          </button>
        </div>
      </div>
    </div>
  );
}
