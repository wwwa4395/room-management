export interface ParsedMonth {
  month: number; // 1..12
  year: number;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatMonthLabel(month: number, year: number): string {
  return `Tháng ${pad2(month)}/${year}`;
}

export function parseMonthLabel(label: string): ParsedMonth | null {
  const match = label.trim().match(/(\d{1,2})\s*\/\s*(\d{4})/);
  if (!match) return null;
  const month = Number(match[1]);
  const year = Number(match[2]);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return null;
  return { month, year };
}

export function compareMonthLabels(a: string, b: string): number {
  const pa = parseMonthLabel(a);
  const pb = parseMonthLabel(b);
  if (!pa && !pb) return a.localeCompare(b);
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.year !== pb.year) return pa.year - pb.year;
  return pa.month - pb.month;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getNextMonthFromLabel(label: string): ParsedMonth {
  const parsed = parseMonthLabel(label);
  if (!parsed) {
    const now = new Date();
    return { month: now.getMonth() + 1, year: now.getFullYear() };
  }
  if (parsed.month === 12) {
    return { month: 1, year: parsed.year + 1 };
  }
  return { month: parsed.month + 1, year: parsed.year };
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatNowTimestamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function formatIsoToShortVi(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return `${pad2(parsed.day)}/${pad2(parsed.month)}`;
}

export function formatIsoToFullVi(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return `${pad2(parsed.day)}/${pad2(parsed.month)}/${parsed.year}`;
}

export function formatTimestampDisplay(ts: string): string {
  if (!ts) return '';
  const trimmed = ts.trim();
  // Match YYYY-MM-DD HH:mm(:ss)?
  const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
  if (m) {
    return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`;
  }
  return trimmed;
}

/**
 * Builds Monday-first calendar cells for a given month (null for leading/trailing blanks).
 */
export function buildMonthCalendarGrid(year: number, month: number): (string | null)[] {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const mondayOffset = (firstDayOfWeek + 6) % 7; // 0=Mon..6=Sun
  const totalDays = getDaysInMonth(year, month);

  const cells: (string | null)[] = [];
  for (let i = 0; i < mondayOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= totalDays; d++) {
    cells.push(toIsoDate(year, month, d));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

/**
 * Deduplicates and sorts YYYY-MM-DD strings ascending.
 */
export function normalizeDates(dates: string[]): string[] {
  const set = new Set<string>();
  for (const d of dates) {
    if (parseIsoDate(d)) {
      set.add(d.trim());
    }
  }
  return Array.from(set).sort();
}

/**
 * Expands two YYYY-MM-DD endpoints into an inclusive list of YYYY-MM-DD dates.
 */
export function expandDateRange(startIso: string, endIso: string): string[] {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  if (!a || !b) return [];

  let start = new Date(a.year, a.month - 1, a.day);
  let end = new Date(b.year, b.month - 1, b.day);
  if (start > end) {
    [start, end] = [end, start];
  }

  const out: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    out.push(toIsoDate(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function isNextCalendarDay(prevIso: string, currIso: string): boolean {
  const p = parseIsoDate(prevIso);
  const c = parseIsoDate(currIso);
  if (!p || !c) return false;
  const d1 = new Date(p.year, p.month - 1, p.day);
  const d2 = new Date(c.year, c.month - 1, c.day);
  const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

export interface DateRangeGroup {
  start: string;
  end: string;
  dates: string[];
  label: string;
}

/**
 * Groups sorted unique dates into consecutive range objects.
 */
export function groupConsecutiveDates(dates: string[]): DateRangeGroup[] {
  const sorted = normalizeDates(dates);
  if (sorted.length === 0) return [];

  const groups: DateRangeGroup[] = [];
  let start = sorted[0];
  let end = sorted[0];
  let bucket: string[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (isNextCalendarDay(end, curr)) {
      end = curr;
      bucket.push(curr);
    } else {
      groups.push({
        start,
        end,
        dates: bucket,
        label:
          start === end
            ? formatIsoToShortVi(start)
            : `${formatIsoToShortVi(start)}–${formatIsoToShortVi(end)}`,
      });
      start = curr;
      end = curr;
      bucket = [curr];
    }
  }

  groups.push({
    start,
    end,
    dates: bucket,
    label:
      start === end
        ? formatIsoToShortVi(start)
        : `${formatIsoToShortVi(start)}–${formatIsoToShortVi(end)}`,
  });

  return groups;
}

/**
 * Formats an array of YYYY-MM-DD dates into concise readable string:
 * e.g. "03/12–05/12, 12/12, 20/12–22/12".
 */
export function formatAbsentRanges(dates: string[]): string {
  return groupConsecutiveDates(dates)
    .map((g) => g.label)
    .join(', ');
}

export interface DateRangeBounds {
  dateRangeStart?: string;
  dateRangeEnd?: string;
}

/**
 * Computes default [dateRangeStart, dateRangeEnd] for a month label
 * (fallback for legacy blocks without explicit bounds).
 */
export function getFallbackDateRangeForMonth(
  monthLabel: string,
  defaultDays?: number,
): { dateRangeStart: string; dateRangeEnd: string } {
  const parsed = parseMonthLabel(monthLabel);
  const now = new Date();
  const year = parsed?.year ?? now.getFullYear();
  const month = parsed?.month ?? now.getMonth() + 1;
  const maxDay = getDaysInMonth(year, month);
  const endDay =
    defaultDays && defaultDays >= 1 && defaultDays <= maxDay ? defaultDays : maxDay;
  return {
    dateRangeStart: toIsoDate(year, month, 1),
    dateRangeEnd: toIsoDate(year, month, endDay),
  };
}

/**
 * Counts total calendar days between two YYYY-MM-DD dates (inclusive of both endpoints).
 * Returns 0 if invalid or end < start.
 */
export function countDaysInclusive(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  if (!a || !b) return 0;
  const d1 = Date.UTC(a.year, a.month - 1, a.day);
  const d2 = Date.UTC(b.year, b.month - 1, b.day);
  if (d2 < d1) return 0;
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Checks if an ISO date YYYY-MM-DD lies within [startIso, endIso] inclusive.
 */
export function isIsoDateInRange(
  iso: string,
  startIso: string,
  endIso: string,
): boolean {
  if (!parseIsoDate(iso) || !parseIsoDate(startIso) || !parseIsoDate(endIso)) {
    return false;
  }
  return iso >= startIso && iso <= endIso;
}

/**
 * Returns the ordered list of calendar months ({ year, month }) spanned by [startIso, endIso].
 * Supports cross-month and cross-year cycles (e.g. 26/11 -> 25/12 or 01/12 -> 02/01).
 */
export function getCalendarMonthsInRange(
  startIso: string,
  endIso: string,
): ParsedMonth[] {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  if (!a || !b) return [];
  if (endIso < startIso) return [{ year: a.year, month: a.month }];

  const result: ParsedMonth[] = [];
  let y = a.year;
  let m = a.month;
  while (y < b.year || (y === b.year && m <= b.month)) {
    result.push({ year: y, month: m });
    if (m === 12) {
      m = 1;
      y += 1;
    } else {
      m += 1;
    }
    if (result.length > 24) break; // safety guard
  }
  return result;
}

/**
 * Parses a human-readable absent dates string (e.g. "03/12–05/12, 12/12")
 * or ISO dates back into normalized YYYY-MM-DD[].
 * Supports cross-month and cross-year cycles when `bounds` is provided.
 */
export function parseAbsentRangesText(
  text: string,
  monthLabel: string,
  bounds?: DateRangeBounds,
): string[] {
  if (!text || !text.trim()) return [];
  const parsedMonth = parseMonthLabel(monthLabel);
  const fallbackYear = parsedMonth?.year ?? new Date().getFullYear();
  const fallbackMonth = parsedMonth?.month ?? new Date().getMonth() + 1;

  const startParsed = bounds?.dateRangeStart ? parseIsoDate(bounds.dateRangeStart) : null;
  const endParsed = bounds?.dateRangeEnd ? parseIsoDate(bounds.dateRangeEnd) : null;

  const resolveYearForDayMonth = (day: number, month: number): number => {
    if (startParsed && endParsed && bounds?.dateRangeStart && bounds?.dateRangeEnd) {
      const candidateYears = Array.from(
        new Set([startParsed.year, endParsed.year, fallbackYear]),
      );
      for (const y of candidateYears) {
        const candidate = toIsoDate(y, month, day);
        if (
          parseIsoDate(candidate) &&
          candidate >= bounds.dateRangeStart &&
          candidate <= bounds.dateRangeEnd
        ) {
          return y;
        }
      }
      // If outside bounds, choose the year whose date is closest to the midpoint of [start, end]
      const startMs = Date.UTC(startParsed.year, startParsed.month - 1, startParsed.day);
      const endMs = Date.UTC(endParsed.year, endParsed.month - 1, endParsed.day);
      const midMs = (startMs + endMs) / 2;
      let bestYear = fallbackYear;
      let bestDist = Number.POSITIVE_INFINITY;
      for (const y of [fallbackYear - 1, fallbackYear, fallbackYear + 1]) {
        const candidate = toIsoDate(y, month, day);
        if (!parseIsoDate(candidate)) continue;
        const dist = Math.abs(Date.UTC(y, month - 1, day) - midMs);
        if (dist < bestDist) {
          bestDist = dist;
          bestYear = y;
        }
      }
      return bestYear;
    }
    return fallbackYear;
  };

  const parseTokenToIso = (token: string): string | null => {
    const clean = token.trim();
    if (!clean) return null;

    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return parseIsoDate(clean) ? clean : null;
    }

    // dd/MM/yyyy
    const fullVi = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (fullVi) {
      const iso = toIsoDate(Number(fullVi[3]), Number(fullVi[2]), Number(fullVi[1]));
      return parseIsoDate(iso) ? iso : null;
    }

    // dd/MM
    const shortVi = clean.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (shortVi) {
      const d = Number(shortVi[1]);
      const m = Number(shortVi[2]);
      const y = resolveYearForDayMonth(d, m);
      const iso = toIsoDate(y, m, d);
      return parseIsoDate(iso) ? iso : null;
    }

    // plain day number
    const dayOnly = clean.match(/^(\d{1,2})$/);
    if (dayOnly) {
      const iso = toIsoDate(fallbackYear, fallbackMonth, Number(dayOnly[1]));
      return parseIsoDate(iso) ? iso : null;
    }

    return null;
  };

  const parts = text.split(/[,;]+/);
  const result: string[] = [];

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    // Check if ISO date single token first (contains hyphens)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const iso = parseTokenToIso(trimmed);
      if (iso) result.push(iso);
      continue;
    }

    // Check ISO range: YYYY-MM-DD–YYYY-MM-DD or YYYY-MM-DD - YYYY-MM-DD
    const isoRange = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s*[–—-]\s*(\d{4}-\d{2}-\d{2})$/);
    if (isoRange) {
      result.push(...expandDateRange(isoRange[1], isoRange[2]));
      continue;
    }

    // Split by en-dash, em-dash, hyphen, or "đến"
    const rangeParts = trimmed.split(/\s*(?:[–—-]|đến)\s*/i);
    if (rangeParts.length === 2) {
      const start = parseTokenToIso(rangeParts[0]);
      const end = parseTokenToIso(rangeParts[1]);
      if (start && end) {
        result.push(...expandDateRange(start, end));
        continue;
      }
    }

    const single = parseTokenToIso(trimmed);
    if (single) {
      result.push(single);
    }
  }

  return normalizeDates(result);
}

/**
 * Default water date picker value: today if inside the selected month,
 * otherwise the last day of that month or first day.
 */
export function getDefaultDateInMonth(monthLabel: string): string {
  const today = getTodayIso();
  const parsed = parseMonthLabel(monthLabel);
  if (!parsed) return today;

  const todayParsed = parseIsoDate(today);
  if (todayParsed && todayParsed.year === parsed.year && todayParsed.month === parsed.month) {
    return today;
  }

  const maxDay = getDaysInMonth(parsed.year, parsed.month);
  const clampedDay = Math.min(todayParsed?.day ?? 1, maxDay);
  return toIsoDate(parsed.year, parsed.month, clampedDay);
}
