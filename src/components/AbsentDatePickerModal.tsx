import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  MousePointerClick,
  Trash2,
  X,
} from 'lucide-react';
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
} from '../utils/dateUtils';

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

export function AbsentDatePickerModal({
  isOpen,
  month,
  memberName,
  waterLogs,
  onClose,
  onSave,
}: AbsentDatePickerModalProps) {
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

      // Default displayed calendar month to the month matching monthLabel if inside allowedMonths, else last or first allowed month
      const labelParsed = parseMonthLabel(month.monthLabel);
      const matchIdx = labelParsed
        ? allowedMonths.findIndex(
            (m) => m.year === labelParsed.year && m.month === labelParsed.month,
          )
        : -1;
      setActiveMonthIdx(matchIdx >= 0 ? matchIdx : 0);
    }
  }, [isOpen, memberData, month.monthLabel, rangeStart, rangeEnd, allowedMonths]);

  const activeCalendarMonth = allowedMonths[Math.min(activeMonthIdx, allowedMonths.length - 1)] ?? allowedMonths[0];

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

  // Live draft calculation using default formulas before saving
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
    // Strictly block out-of-range dates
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

    // Range selection mode: 1st click = start, 2nd click = end -> clamps strictly within [rangeStart, rangeEnd]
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Chọn ngày vắng — {memberName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {month.monthLabel} · Số ngày ở mặc định: <strong>{month.defaultDays} ngày</strong>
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

        {/* Strict Allowed Date Range Notice */}
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-200">
          <Info className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>
            Chỉ được chọn ngày vắng từ{' '}
            <strong>{formatIsoToFullVi(rangeStart)}</strong> đến{' '}
            <strong>{formatIsoToFullVi(rangeEnd)}</strong> ({rangeDaysCount} ngày).
          </span>
        </div>

        {hadManualDaysWithoutDates && selectedDates.length === 0 && (
          <div className="mt-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
            Hiện tại bạn đang có <strong>{memberData.daysStayed}/{month.defaultDays} ngày ở</strong> (chưa đánh dấu ngày cụ thể). Chọn các ngày vắng trên lịch bên dưới để tự động tính lại số ngày ở.
          </div>
        )}

        {/* Mode Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setSelectionMode('single');
                setRangeStartPick(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                selectionMode === 'single'
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-700 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              Chọn từng ngày
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectionMode('range');
                setRangeStartPick(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                selectionMode === 'range'
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-700 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Chọn khoảng ngày
            </button>
          </div>

          {selectedDates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedDates([]);
                setRangeStartPick(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa tất cả ({selectedDates.length})
            </button>
          )}
        </div>

        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {selectionMode === 'single'
            ? 'Bấm trực tiếp vào từng ngày hợp lệ để đánh dấu hoặc bỏ chọn ngày vắng.'
            : rangeStartPick
              ? `Đang chọn khoảng bắt đầu từ ${formatIsoToShortVi(rangeStartPick)} — bấm ngày kết thúc để hoàn tất đợt vắng này.`
              : 'Bấm ngày bắt đầu rồi bấm ngày kết thúc để chọn nhanh 1 đợt về quê (có thể chọn nhiều đợt khác nhau).'}
        </p>

        {/* Calendar Grid (Mon -> Sun) with bounded multi-month navigation */}
        <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
          {/* Calendar Month Header */}
          <div className="mb-2 flex items-center justify-between px-1">
            <button
              type="button"
              disabled={activeMonthIdx <= 0}
              onClick={() => setActiveMonthIdx((idx) => Math.max(0, idx - 1))}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              aria-label="Tháng trước"
              title="Tháng trước trong chu kỳ"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="text-center">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Tháng {pad2(activeCalendarMonth.month)}/{activeCalendarMonth.year}
              </span>
              {allowedMonths.length > 1 && (
                <span className="ml-2 rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {activeMonthIdx + 1}/{allowedMonths.length}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={activeMonthIdx >= allowedMonths.length - 1}
              onClick={() =>
                setActiveMonthIdx((idx) => Math.min(allowedMonths.length - 1, idx + 1))
              }
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              aria-label="Tháng sau"
              title="Tháng sau trong chu kỳ"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1.5 text-xs font-semibold ${
                  idx >= 5
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarCells.map((iso, idx) => {
              if (!iso) {
                return <div key={`blank-${idx}`} className="h-10" />;
              }
              const dayNum = parseIsoDate(iso)?.day ?? '';
              const inAllowedRange = isIsoDateInRange(iso, rangeStart, rangeEnd);
              const isSelected = selectedSet.has(iso);
              const isRangeStart = rangeStartPick === iso;
              const isInPreview = previewRangeSet.has(iso);
              const isWeekend = idx % 7 >= 5;

              let btnClass =
                'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/60 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 dark:hover:border-teal-500';

              if (!inAllowedRange) {
                btnClass =
                  'bg-slate-100/80 text-slate-300 border-slate-100 cursor-not-allowed line-through dark:bg-slate-900/40 dark:text-slate-700 dark:border-slate-800/40';
              } else if (isRangeStart) {
                btnClass =
                  'bg-amber-500 text-white border-amber-600 ring-2 ring-amber-400/50 font-bold';
              } else if (isSelected) {
                btnClass =
                  'bg-rose-500 text-white border-rose-600 font-bold shadow-xs hover:bg-rose-600';
              } else if (isInPreview) {
                btnClass =
                  'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700';
              } else if (isWeekend) {
                btnClass =
                  'bg-white text-rose-600 border-slate-200 hover:border-teal-400 dark:bg-slate-900 dark:text-rose-400 dark:border-slate-800';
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
                      : `Ngoài giới hạn cho phép (${formatIsoToFullVi(rangeStart)} – ${formatIsoToFullVi(rangeEnd)})`
                  }
                  className={`flex h-10 items-center justify-center rounded-xl border text-sm transition-all ${btnClass}`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Ranges Summary */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Ngày vắng đã chọn ({selectedDates.length} ngày):
            </span>
            <span className="font-semibold text-teal-700 dark:text-teal-300">
              Số ngày ở = max(0, {month.defaultDays} − {selectedDates.length}) ={' '}
              <span className="text-sm font-bold">{computedDaysStayed} ngày</span>
            </span>
          </div>

          {rangeGroups.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Không có ngày vắng (ở đủ {month.defaultDays} ngày).
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rangeGroups.map((group) => (
                <span
                  key={group.label}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-200"
                >
                  {group.label}
                  <button
                    type="button"
                    onClick={() => removeRangeGroup(group.dates)}
                    className="rounded-full p-0.5 hover:bg-rose-200 dark:hover:bg-rose-800"
                    aria-label={`Bỏ ${group.label}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Draft Calculation Preview */}
        <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 dark:border-teal-800/60 dark:bg-teal-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
                Ước tính nhanh (công thức mặc định)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Điện nước: {formatVnd(currentElecWater)} →{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatVnd(draftElecWater)}
                </strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tổng cần đóng dự kiến
              </p>
              <p className="text-base font-bold text-teal-700 dark:text-teal-300">
                {formatVnd(draftAmount)}
                {draftAmount !== currentAmount && (
                  <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    (trước: {formatVnd(currentAmount)})
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Footer Buttons */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Lưu ngày ở ({computedDaysStayed} ngày)
          </button>
        </div>
      </div>
    </div>
  );
}
