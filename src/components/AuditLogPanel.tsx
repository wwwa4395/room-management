import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { MEMBERS } from '../constants/room';
import type { AuditLogEntry } from '../types';
import { formatTimestampDisplay } from '../utils/dateUtils';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  monthLabels: string[];
  currentMonthLabel: string;
}

export function AuditLogPanel({
  logs,
  monthLabels,
  currentMonthLabel,
}: AuditLogPanelProps) {
  const [filterMonth, setFilterMonth] = useState<string>(currentMonthLabel);
  const [filterActor, setFilterActor] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const actorOptions = useMemo(() => {
    const set = new Set<string>([...MEMBERS, 'Hệ thống']);
    for (const log of logs) {
      if (log.actor) set.add(log.actor);
    }
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (filterMonth !== 'ALL' && log.monthLabel !== filterMonth) return false;
      if (filterActor !== 'ALL' && log.actor !== filterActor) return false;
      if (q) {
        const hay = `${log.category} ${log.oldValue} ${log.newValue} ${log.actor} ${log.monthLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, filterMonth, filterActor, searchQuery]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Audit Log — Lịch sử thay đổi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hiển thị {filteredLogs.length} / {logs.length} bản ghi thay đổi
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Tất cả các tháng</option>
            {monthLabels.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>

          <select
            value={filterActor}
            onChange={(e) => setFilterActor(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Tất cả thành viên</option>
            {actorOptions.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm hạng mục..."
              className="w-40 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-700 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">
          Không có bản ghi lịch sử nào phù hợp với bộ lọc.
        </div>
      ) : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="px-4 py-2.5 font-semibold">Thời gian</th>
                <th className="px-3 py-2.5 font-semibold">Tháng</th>
                <th className="px-3 py-2.5 font-semibold">Người thao tác</th>
                <th className="px-3 py-2.5 font-semibold">Hạng mục</th>
                <th className="px-3 py-2.5 font-semibold">Giá trị cũ</th>
                <th className="px-4 py-2.5 font-semibold">Giá trị mới</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLogs.map((log, idx) => (
                <tr
                  key={`${log.timestamp}-${log.actor}-${idx}`}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {formatTimestampDisplay(log.timestamp)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                    {log.monthLabel}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {log.actor}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-100">
                    {log.category}
                  </td>
                  <td className="max-w-[220px] break-words px-3 py-2.5 text-slate-500 dark:text-slate-400">
                    {log.oldValue}
                  </td>
                  <td className="max-w-[240px] break-words px-4 py-2.5 font-medium text-teal-700 dark:text-teal-300">
                    {log.newValue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
