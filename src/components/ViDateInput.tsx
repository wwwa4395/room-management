import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
const POPOVER_WIDTH = 276;
const POPOVER_EST_HEIGHT = 324;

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
 * Renders the calendar popover in a document.body portal so parent overflow-hidden
 * or scrollable modals never clip it.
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
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [textValue, setTextValue] = useState(() =>
    value && parseIsoDate(value) ? formatIsoToFullVi(value) : '',
  );
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const initialParsed = parseIsoDate(value) ?? parseIsoDate(getTodayIso())!;
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);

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

  const updatePopoverPosition = useCallback(() => {
    const trigger = containerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const margin = 8;

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top = rect.bottom + gap;
    if (spaceBelow < POPOVER_EST_HEIGHT + margin && spaceAbove > spaceBelow) {
      top = Math.max(margin, rect.top - POPOVER_EST_HEIGHT - gap);
    } else if (top + POPOVER_EST_HEIGHT > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - POPOVER_EST_HEIGHT - margin);
    }

    const left = Math.min(
      Math.max(margin, rect.left),
      Math.max(margin, window.innerWidth - POPOVER_WIDTH - margin),
    );

    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverPosition();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inPopover = popoverRef.current?.contains(target);
      if (!inTrigger && !inPopover) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [isOpen, updatePopoverPosition]);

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

  const popover =
    isOpen && !disabled
      ? createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${POPOVER_WIDTH}px`,
            }}
            className="z-[90] rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                aria-label="Tháng trước"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
                Tháng {pad2(viewMonth)}/{viewYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                aria-label="Tháng sau"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                if (!iso) return <div key={`empty-${idx}`} className="h-8" />;
                const dayNum = parseIsoDate(iso)?.day ?? '';
                const isSelected = iso === value;
                const isToday = iso === todayIso;

                let btnClass =
                  'text-[var(--color-foreground)] hover:bg-[var(--calendar-range-tint)] hover:text-[var(--calendar-range-text)]';
                if (isSelected) {
                  btnClass =
                    'bg-[var(--calendar-selected)] text-[var(--calendar-selected-text)] font-semibold';
                } else if (isToday) {
                  btnClass =
                    'border border-[var(--color-secondary)] text-[var(--color-secondary)] font-medium';
                }

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handlePickDay(iso)}
                    className={`flex h-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors ${btnClass}`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-[var(--color-divider)] pt-2">
              <button
                type="button"
                onClick={() => handlePickDay(todayIso)}
                className="text-[11px] font-medium text-[var(--color-secondary)] hover:underline tabular-nums"
              >
                Hôm nay ({formatIsoToFullVi(todayIso)})
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[11px] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                Đóng
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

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
          className={`w-full pr-9 tabular-nums ${className}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) {
              if (!isOpen) updatePopoverPosition();
              setIsOpen((prev) => !prev);
            }
          }}
          className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-muted-foreground)] transition hover:bg-[var(--color-muted)] hover:text-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-45"
          aria-label="Mở lịch chọn ngày"
          title="Chọn ngày (dd/mm/yyyy)"
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      {popover}
    </div>
  );
}
