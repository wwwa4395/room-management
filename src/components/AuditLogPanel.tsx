import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { MEMBERS } from '../constants/room';
import type { AuditLogEntry } from '../types';
import { formatMonthLabel, formatTimestampDisplay } from '../utils/dateUtils';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  monthLabels: string[];
  currentMonthLabel: string;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

/**
 * Normalizes month labels in Audit Log rows so legacy rows auto-formatted by
 * Google Sheets locale (e.g. "01/12/2026", "2026-12-01", "12/2026") still match
 * "Tháng 12/2026" cleanly without requiring backend edits.
 */
function normalizeAuditMonthLabel(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';

  // "Tháng 12/2026" or "Tháng 1/2027"
  const thMatch = s.match(/^Tháng\s+(\d{1,2})\s*\/\s*(\d{4})$/i);
  if (thMatch) {
    return formatMonthLabel(Number(thMatch[1]), Number(thMatch[2]));
  }

  // ISO date: "2026-12-01" or "2026-12-01 00:00"
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return formatMonthLabel(Number(isoMatch[2]), Number(isoMatch[1]));
  }

  // Vietnamese full date: "01/12/2026"
  const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    return formatMonthLabel(Number(dmyMatch[2]), Number(dmyMatch[3]));
  }

  // "12/2026"
  const myMatch = s.match(/^(\d{1,2})\/(\d{4})$/);
  if (myMatch) {
    return formatMonthLabel(Number(myMatch[1]), Number(myMatch[2]));
  }

  return s;
}

function buildPageNumbers(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function AuditLogPanel({
  logs,
  monthLabels,
  currentMonthLabel,
}: AuditLogPanelProps) {
  const [filterMonth, setFilterMonth] = useState<string>('ALL');
  const [filterActor, setFilterActor] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const normalizedLogs = useMemo(
    () =>
      logs.map((log) => ({
        ...log,
        normalizedMonth: normalizeAuditMonthLabel(log.monthLabel),
      })),
    [logs],
  );

  const monthFilterOptions = useMemo(() => {
    const set = new Set<string>(monthLabels.map(normalizeAuditMonthLabel).filter(Boolean));
    if (currentMonthLabel) set.add(normalizeAuditMonthLabel(currentMonthLabel));
    for (const log of normalizedLogs) {
      if (log.normalizedMonth) set.add(log.normalizedMonth);
    }
    return Array.from(set);
  }, [monthLabels, currentMonthLabel, normalizedLogs]);

  const actorOptions = useMemo(() => {
    const set = new Set<string>([...MEMBERS, 'Hệ thống']);
    for (const log of logs) {
      if (log.actor) set.add(log.actor);
    }
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetMonth = filterMonth === 'ALL' ? 'ALL' : normalizeAuditMonthLabel(filterMonth);
    return normalizedLogs.filter((log) => {
      if (targetMonth !== 'ALL' && log.normalizedMonth !== targetMonth) return false;
      if (filterActor !== 'ALL' && log.actor !== filterActor) return false;
      if (q) {
        const hay = `${log.category} ${log.oldValue} ${log.newValue} ${log.actor} ${log.normalizedMonth}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normalizedLogs, filterMonth, filterActor, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  // Reset to page 1 when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterMonth, filterActor, searchQuery, pageSize]);

  // Clamp if data shrinks
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, filteredLogs.length);
  const pageLogs = filteredLogs.slice(startIdx, endIdx);
  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages],
  );

  return (
    <section className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
      {/* Header + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            Audit Log
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {filteredLogs.length} / {logs.length} bản ghi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo tháng"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="min-h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-2.5 py-1.5 text-xs text-[var(--color-foreground)] sm:min-h-8"
          >
            <option value="ALL">Tất cả tháng</option>
            {monthFilterOptions.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo thành viên"
            value={filterActor}
            onChange={(e) => setFilterActor(e.target.value)}
            className="min-h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-2.5 py-1.5 text-xs text-[var(--color-foreground)] sm:min-h-8"
          >
            <option value="ALL">Tất cả thành viên</option>
            {actorOptions.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted-foreground)]"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Tìm trong Audit Log"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm hạng mục..."
              className="min-h-9 w-40 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] py-1.5 pr-2.5 pl-8 text-xs text-[var(--color-foreground)] sm:min-h-8"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      {filteredLogs.length === 0 ? (
        <div className="p-8 text-center text-xs text-[var(--color-muted-foreground)]">
          Không có bản ghi phù hợp.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--color-border)] bg-[var(--table-header-bg)] text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                <tr>
                  <th className="px-4 py-2.5 sm:px-5">Thời gian</th>
                  <th className="px-3 py-2.5">Tháng</th>
                  <th className="px-3 py-2.5">Người sửa</th>
                  <th className="px-3 py-2.5">Hạng mục</th>
                  <th className="px-3 py-2.5">Cũ</th>
                  <th className="px-4 py-2.5 sm:px-5">Mới</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)]">
                {pageLogs.map((log, idx) => (
                  <tr
                    key={`${log.timestamp}-${log.actor}-${startIdx + idx}`}
                    className="hover:bg-[var(--table-row-hover)]"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums sm:px-5">
                      {formatTimestampDisplay(log.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--color-foreground)] tabular-nums">
                      {log.normalizedMonth || log.monthLabel || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[var(--color-foreground)]">
                      {log.actor}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[var(--color-foreground)]">
                      {log.category}
                    </td>
                    <td className="max-w-[220px] break-words px-3 py-2.5 text-[var(--color-muted-foreground)]">
                      {log.oldValue}
                    </td>
                    <td className="max-w-[240px] break-words px-4 py-2.5 font-medium text-[#047857] sm:px-5 dark:text-[#34D399]">
                      {log.newValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-muted)]/40 px-4 py-3 text-xs sm:px-5">
            <div className="flex flex-wrap items-center gap-3 text-[var(--color-muted-foreground)] tabular-nums">
              <span>
                Hiển thị{' '}
                <strong className="font-semibold text-[var(--color-foreground)]">
                  {startIdx + 1}–{endIdx}
                </strong>{' '}
                trong{' '}
                <strong className="font-semibold text-[var(--color-foreground)]">
                  {filteredLogs.length}
                </strong>{' '}
                bản ghi
              </span>

              <label className="inline-flex items-center gap-1.5">
                <span>Mỗi trang:</span>
                <select
                  aria-label="Số bản ghi mỗi trang"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="min-h-8 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 py-1 text-xs font-medium text-[var(--color-foreground)]"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <nav aria-label="Phân trang Audit Log" className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1 text-xs font-medium text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Trước</span>
              </button>

              {pageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-1.5 text-[var(--color-muted-foreground)]"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    aria-current={item === safePage ? 'page' : undefined}
                    className={`min-h-8 min-w-8 rounded-md px-2 py-1 text-xs font-medium tabular-nums transition ${
                      item === safePage
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:border-[var(--color-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                ),
              )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1 text-xs font-medium text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="hidden sm:inline">Sau</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
