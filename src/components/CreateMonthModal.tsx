import { useEffect, useState, type FormEvent } from 'react';
import { CalendarPlus, CalendarRange, Loader2, X } from 'lucide-react';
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

export function CreateMonthModal({
  isOpen,
  existingMonthLabels,
  latestMonthLabel,
  onClose,
  onCreate,
}: CreateMonthModalProps) {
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
      setError(`${candidateLabel} đã tồn tại. Vui lòng chọn tháng khác.`);
      return;
    }
    if (isInvalidRange) {
      setError('Ngày kết thúc chu kỳ phải lớn hơn hoặc bằng ngày bắt đầu.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Tạo tháng mới (thủ công)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nối block mới xuống cuối tab Du_lieu_thang (cách 2 dòng trống) kèm công thức thật.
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tháng
              </label>
              <select
                value={month}
                onChange={(e) => handleMonthOrYearChange(Number(e.target.value), year)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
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
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-2.5 text-sm ${
              isDuplicate
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-teal-200 bg-teal-50/70 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-200'
            }`}
          >
            Tên block sẽ tạo: <strong>{candidateLabel}</strong>
            {isDuplicate && ' — Tháng này đã tồn tại!'}
          </div>

          {/* Giới hạn Date Picker ngày vắng cho chu kỳ tháng mới */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <CalendarRange className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>Giới hạn chu kỳ chọn ngày vắng</span>
              </div>
              {rangeDays > 0 && (
                <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-900/50 dark:text-teal-300">
                  {rangeDays} ngày
                </span>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ngày bắt đầu chu kỳ (dd/mm/yyyy)
                </label>
                <div className="mt-1">
                  <ViDateInput
                    value={dateRangeStart}
                    onChange={(nextIso) => handleDateRangeChange(nextIso, dateRangeEnd)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ngày kết thúc chu kỳ (dd/mm/yyyy)
                </label>
                <div className="mt-1">
                  <ViDateInput
                    value={dateRangeEnd}
                    onChange={(nextIso) => handleDateRangeChange(dateRangeStart, nextIso)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Hỗ trợ cả chu kỳ vắt qua 2 tháng dương lịch (VD: 26/11 → 25/12). Tự gợi ý Số ngày ở mặc định theo số ngày trong khoảng.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tiền điện, nước (nghìn đồng)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="0 (có thể nhập sau)"
                value={electricityWaterFee}
                onChange={(e) => setElectricityWaterFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                = {formatVnd(Number(electricityWaterFee) || 0)}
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
                value={wifiFee}
                onChange={(e) => setWifiFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                = {formatVnd(Number(wifiFee) || 0)}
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
                value={cleaningFee}
                onChange={(e) => setCleaningFee(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                = {formatVnd(Number(cleaningFee) || 0)} (trừ cố định ở Khang)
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
                value={waterUnitPrice}
                onChange={(e) => setWaterUnitPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">
                = {formatVnd(Number(waterUnitPrice) || 0)} / bình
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
                value={defaultDays}
                onChange={(e) => setDefaultDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {[28, 30, 31].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDefaultDays(String(d))}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      Number(defaultDays) === d
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {d} ngày
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Số ngày Wifi mặc định
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={defaultWifiDays}
                onChange={(e) => setDefaultWifiDays(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || isDuplicate || isInvalidRange}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Tạo {candidateLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
