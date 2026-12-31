import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { DEFAULT_NEW_MONTH_VALUES } from '../constants/room';
import type { BillsInput } from '../types';
import { formatVnd } from '../utils/calculations';
import {
  countDaysInclusive,
  formatMonthLabel,
  getDaysInMonth,
  getNextMonthFromLabel,
  toIsoDate,
} from '../utils/dateUtils';
import { useModalA11y } from './useModalA11y';
import { ViDateInput } from './ViDateInput';

interface CreateMonthModalProps {
  isOpen: boolean;
  existingMonthLabels: string[];
  latestMonthLabel: string;
  onClose: () => void;
  onCreate: (
    monthLabel: string,
    bills: BillsInput,
    dateRange: { dateRangeStart: string; dateRangeEnd: string },
  ) => Promise<void>;
}

const fieldClass =
  'mt-1 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-xs font-medium text-[var(--color-foreground)] tabular-nums sm:min-h-9';

export function CreateMonthModal({
  isOpen,
  existingMonthLabels,
  latestMonthLabel,
  onClose,
  onCreate,
}: CreateMonthModalProps) {
  const dialogRef = useModalA11y(isOpen, onClose);
  const next = getNextMonthFromLabel(latestMonthLabel);

  const [month, setMonth] = useState(next.month);
  const [year, setYear] = useState(next.year);
  const [dateRangeStart, setDateRangeStart] = useState(() =>
    toIsoDate(next.year, next.month, 1),
  );
  const [dateRangeEnd, setDateRangeEnd] = useState(() =>
    toIsoDate(next.year, next.month, getDaysInMonth(next.year, next.month)),
  );
  const [cleaningFee, setCleaningFee] = useState(String(DEFAULT_NEW_MONTH_VALUES.cleaningFee));
  const [electricityWaterFee, setElectricityWaterFee] = useState('');
  const [wifiFee, setWifiFee] = useState(String(DEFAULT_NEW_MONTH_VALUES.wifiFee));
  const [waterUnitPrice, setWaterUnitPrice] = useState(
    String(DEFAULT_NEW_MONTH_VALUES.waterUnitPrice),
  );
  const [defaultDays, setDefaultDays] = useState(
    String(getDaysInMonth(next.year, next.month)),
  );
  const [defaultWifiDays, setDefaultWifiDays] = useState(
    String(DEFAULT_NEW_MONTH_VALUES.defaultWifiDays),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const n = getNextMonthFromLabel(latestMonthLabel);
      const maxD = getDaysInMonth(n.year, n.month);
      setMonth(n.month);
      setYear(n.year);
      setDateRangeStart(toIsoDate(n.year, n.month, 1));
      setDateRangeEnd(toIsoDate(n.year, n.month, maxD));
      setCleaningFee(String(DEFAULT_NEW_MONTH_VALUES.cleaningFee));
      setElectricityWaterFee('');
      setWifiFee(String(DEFAULT_NEW_MONTH_VALUES.wifiFee));
      setWaterUnitPrice(String(DEFAULT_NEW_MONTH_VALUES.waterUnitPrice));
      setDefaultDays(String(maxD));
      setDefaultWifiDays(String(DEFAULT_NEW_MONTH_VALUES.defaultWifiDays));
      setError(null);
    }
  }, [isOpen, latestMonthLabel]);

  if (!isOpen) return null;

  const candidateLabel = formatMonthLabel(month, year);
  const isDuplicate = existingMonthLabels.some(
    (lbl) => lbl.trim().toLowerCase() === candidateLabel.toLowerCase(),
  );
  const rangeDays = countDaysInclusive(dateRangeStart, dateRangeEnd);
  const isInvalidRange = !dateRangeStart || !dateRangeEnd || rangeDays <= 0;

  const handleMonthOrYearChange = (newMonth: number, newYear: number) => {
    const maxD = getDaysInMonth(newYear, newMonth);
    setMonth(newMonth);
    setYear(newYear);
    setDateRangeStart(toIsoDate(newYear, newMonth, 1));
    setDateRangeEnd(toIsoDate(newYear, newMonth, maxD));
    setDefaultDays(String(maxD));
    setError(null);
  };

  const handleDateRangeChange = (nextStart: string, nextEnd: string) => {
    setDateRangeStart(nextStart);
    setDateRangeEnd(nextEnd);
    const days = countDaysInclusive(nextStart, nextEnd);
    if (days > 0) {
      setDefaultDays(String(days));
    }
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isDuplicate) {
      setError(`${candidateLabel} đã tồn tại.`);
      return;
    }
    if (isInvalidRange) {
      setError('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }

    const parsedBills: BillsInput = {
      cleaningFee: Math.max(0, Number(cleaningFee) || 0),
      electricityWaterFee: Math.max(0, Number(electricityWaterFee) || 0),
      wifiFee: Math.max(0, Number(wifiFee) || 0),
      waterUnitPrice: Math.max(0, Number(waterUnitPrice) || 0),
      defaultDays: Math.max(1, Math.round(Number(defaultDays) || rangeDays || 30)),
      defaultWifiDays: Math.max(1, Math.round(Number(defaultWifiDays) || 30)),
    };

    setSubmitting(true);
    setError(null);
    try {
      await onCreate(candidateLabel, parsedBills, {
        dateRangeStart,
        dateRangeEnd,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo tháng mới.');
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
        aria-labelledby="create-month-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="create-month-title"
              className="text-base font-semibold text-[var(--color-foreground)]"
            >
              Tạo tháng mới
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
              Nối block mới trên Google Sheets kèm công thức tự động.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
            aria-label="Đóng hộp thoại tạo tháng mới"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Tháng
              </label>
              <select
                value={month}
                onChange={(e) => handleMonthOrYearChange(Number(e.target.value), year)}
                className={fieldClass}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Năm
              </label>
              <input
                type="number"
                min={2024}
                max={2099}
                value={year}
                onChange={(e) =>
                  handleMonthOrYearChange(month, Number(e.target.value) || next.year)
                }
                className={fieldClass}
              />
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 text-xs tabular-nums ${
              isDuplicate
                ? 'border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] text-[var(--color-destructive)]'
                : 'border-[var(--color-primary-border)] bg-[var(--color-primary-tint)] text-[#1E40AF] dark:text-[#93C5FD]'
            }`}
          >
            Block tạo mới: <strong>{candidateLabel}</strong>
            {isDuplicate && ' — Đã tồn tại'}
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--color-foreground)]">
                Giới hạn ngày vắng
              </span>
              {rangeDays > 0 && (
                <span className="font-semibold text-[#047857] tabular-nums dark:text-[#34D399]">
                  {rangeDays} ngày
                </span>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-[var(--color-muted-foreground)]">
                  Từ ngày (dd/mm/yyyy)
                </label>
                <div className="mt-1">
                  <ViDateInput
                    value={dateRangeStart}
                    onChange={(nextIso) => handleDateRangeChange(nextIso, dateRangeEnd)}
                    className="min-h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--color-muted-foreground)]">
                  Đến ngày (dd/mm/yyyy)
                </label>
                <div className="mt-1">
                  <ViDateInput
                    value={dateRangeEnd}
                    onChange={(nextIso) => handleDateRangeChange(dateRangeStart, nextIso)}
                    className="min-h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Tiền điện, nước (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="0"
                value={electricityWaterFee}
                onChange={(e) => setElectricityWaterFee(e.target.value)}
                className={fieldClass}
              />
              <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(Number(electricityWaterFee) || 0)}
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
                value={wifiFee}
                onChange={(e) => setWifiFee(e.target.value)}
                className={fieldClass}
              />
              <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(Number(wifiFee) || 0)}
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
                value={cleaningFee}
                onChange={(e) => setCleaningFee(e.target.value)}
                className={fieldClass}
              />
              <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(Number(cleaningFee) || 0)} (Khang ứng)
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
                value={waterUnitPrice}
                onChange={(e) => setWaterUnitPrice(e.target.value)}
                className={fieldClass}
              />
              <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                = {formatVnd(Number(waterUnitPrice) || 0)} / bình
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
                value={defaultDays}
                onChange={(e) => setDefaultDays(e.target.value)}
                className={fieldClass}
              />
              <div className="mt-1.5 flex gap-1.5">
                {[28, 30, 31].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDefaultDays(String(d))}
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium tabular-nums transition ${
                      Number(defaultDays) === d
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Số ngày Wifi mặc định
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={defaultWifiDays}
                onChange={(e) => setDefaultWifiDays(e.target.value)}
                className={fieldClass}
              />
            </div>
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
              disabled={submitting || isDuplicate || isInvalidRange}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] disabled:opacity-45 sm:min-h-9"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Tạo {candidateLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
