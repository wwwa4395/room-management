import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildMonthCalendarGrid,
  formatIsoToFullVi,
  getDaysInMonth,
  getTodayIso,
  pad2,
  parseIsoDate,
  toIsoDate,
} from '../utils/dateUtils';

interface ViDateInputProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  id?: string;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function parseViInputToIso(raw: string): string | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || year < 1900 || year > 2100) return null;
  if (day < 1 || day > getDaysInMonth(year, month)) return null;
  return toIsoDate(year, month, day);
}

/**
 * Custom Vietnamese date input that ALWAYS displays and accepts dd/mm/yyyy
 * regardless of the user's OS/browser locale, while emitting YYYY-MM-DD.
 */
export function ViDateInput({
  value,
  onChange,
  disabled = false,
  className = '',
  placeholder = 'dd/mm/yyyy',
  id,
}: ViDateInputProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [textValue, setTextValue] = useState(() =>
    value && parseIsoDate(value) ? formatIsoToFullVi(value) : '',
  );
  const [isOpen, setIsOpen] = useState(false);

  const initialParsed = parseIsoDate(value) ?? parseIsoDate(getTodayIso())!;
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);

  // Sync displayed text & calendar month whenever external value changes
  useEffect(() => {
    if (value && parseIsoDate(value)) {
      setTextValue(formatIsoToFullVi(value));
      const p = parseIsoDate(value)!;
      setViewYear(p.year);
      setViewMonth(p.month);
    } else {
      setTextValue('');
    }
  }, [value]);

  // Close popover on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const todayIso = getTodayIso();

  const handleTextChange = (nextText: string) => {
    setTextValue(nextText);
    const parsedIso = parseViInputToIso(nextText);
    if (parsedIso) {
      onChange(parsedIso);
      const p = parseIsoDate(parsedIso)!;
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  };

  const handleBlur = () => {
    const parsedIso = parseViInputToIso(textValue);
    if (parsedIso) {
      setTextValue(formatIsoToFullVi(parsedIso));
      if (parsedIso !== value) {
        onChange(parsedIso);
      }
    } else {
      // Revert to last valid external value
      setTextValue(value && parseIsoDate(value) ? formatIsoToFullVi(value) : '');
    }
  };

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePickDay = (iso: string) => {
    onChange(iso);
    setTextValue(formatIsoToFullVi(iso));
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={textValue}
          placeholder={placeholder}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          className={`w-full pr-9 ${className}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) setIsOpen((prev) => !prev);
          }}
          className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-700 dark:hover:text-teal-300"
          aria-label="Mở lịch chọn ngày"
          title="Chọn ngày trên lịch (dd/mm/yyyy)"
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>

      {isOpen && !disabled && (
        <div className="absolute left-0 z-50 mt-1.5 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {/* Month Header */}
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Tháng {pad2(viewMonth)}/{viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Tháng sau"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1 text-[11px] font-semibold ${
                  idx >= 5
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((iso, idx) => {
              if (!iso) return <div key={`empty-${idx}`} className="h-8" />;
              const dayNum = parseIsoDate(iso)?.day ?? '';
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              const isWeekend = idx % 7 >= 5;

              let btnClass =
                'text-slate-700 hover:bg-teal-50 hover:text-teal-700 dark:text-slate-200 dark:hover:bg-teal-950/60 dark:hover:text-teal-300';
              if (isSelected) {
                btnClass = 'bg-teal-600 text-white font-bold shadow-xs';
              } else if (isToday) {
                btnClass =
                  'border border-teal-400 text-teal-700 font-semibold dark:border-teal-500 dark:text-teal-300';
              } else if (isWeekend) {
                btnClass =
                  'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40';
              }

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => handlePickDay(iso)}
                  className={`flex h-8 items-center justify-center rounded-lg text-xs transition ${btnClass}`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Quick Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handlePickDay(todayIso)}
              className="text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
            >
              Hôm nay ({formatIsoToFullVi(todayIso)})
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
