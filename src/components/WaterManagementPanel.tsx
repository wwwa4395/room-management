import { useEffect, useState, type FormEvent } from 'react';
import { Droplets, Loader2, Lock, Plus, Trash2, Zap } from 'lucide-react';
import { isWaterManager, WATER_MANAGERS } from '../constants/room';
import type { MemberName, MonthBlock, WaterEntry } from '../types';
import { formatVnd } from '../utils/calculations';
import {
  formatIsoToFullVi,
  getDefaultDateInMonth,
  getTodayIso,
} from '../utils/dateUtils';
import { ViDateInput } from './ViDateInput';

interface WaterManagementPanelProps {
  month: MonthBlock;
  waterLogs: WaterEntry[];
  currentUser: MemberName;
  onAddWater: (params: {
    member: 'Minh' | 'Trọng';
    date: string;
    bottles: number;
  }) => Promise<void>;
  onDeleteWater: (id: string) => Promise<void>;
}

export function WaterManagementPanel({
  month,
  waterLogs,
  currentUser,
  onAddWater,
  onDeleteWater,
}: WaterManagementPanelProps) {
  const canManage = isWaterManager(currentUser);
  const isLocked = month.status === 'Đã khóa sổ';

  const [selectedMember, setSelectedMember] = useState<'Minh' | 'Trọng'>(
    canManage ? currentUser : 'Minh',
  );
  const [date, setDate] = useState(() => getDefaultDateInMonth(month.monthLabel));
  const [bottles, setBottles] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [quickAdding, setQuickAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isWaterManager(currentUser)) {
      setSelectedMember(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    setDate(getDefaultDateInMonth(month.monthLabel));
  }, [month.monthLabel]);

  const monthLogs = waterLogs
    .filter((w) => w.monthLabel === month.monthLabel)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const minhCount = monthLogs
    .filter((w) => w.member === 'Minh')
    .reduce((sum, w) => sum + w.bottles, 0);
  const trongCount = monthLogs
    .filter((w) => w.member === 'Trọng')
    .reduce((sum, w) => sum + w.bottles, 0);
  const totalBottles = minhCount + trongCount;

  const handleQuickAddToday = async () => {
    if (!canManage || isLocked) return;
    setQuickAdding(true);
    setError(null);
    try {
      await onAddWater({
        member: currentUser,
        date: getTodayIso(),
        bottles: 1,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm nước uống.');
    } finally {
      setQuickAdding(false);
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || isLocked) return;
    const qty = Math.max(1, Math.round(Number(bottles) || 0));
    if (!date) {
      setError('Vui lòng chọn ngày lấy nước.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onAddWater({
        member: selectedMember,
        date,
        bottles: qty,
      });
      setBottles('1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm lượt lấy nước.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canManage || isLocked) return;
    setDeletingId(id);
    setError(null);
    try {
      await onDeleteWater(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa lượt lấy nước.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Droplets className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {canManage ? 'Quản lý nước uống' : 'Lịch sử lấy nước uống'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {month.monthLabel} · Tổng <strong>{totalBottles} bình</strong> (Minh: {minhCount}, Trọng: {trongCount}) ·{' '}
              {formatVnd(totalBottles * month.waterUnitPrice)}
            </p>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            disabled={isLocked || quickAdding}
            onClick={handleQuickAddToday}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            title={
              isLocked
                ? 'Tháng đã khóa sổ'
                : `Ghi nhanh +1 bình cho ${currentUser} ngày ${formatIsoToFullVi(getTodayIso())}`
            }
          >
            {quickAdding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            <span>+1 bình hôm nay ({currentUser})</span>
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {/* Add Water Form (Only Minh & Trọng) */}
        {canManage && (
          <div className="mb-5">
            {isLocked ? (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  {month.monthLabel} đã khóa sổ — không thể thêm hoặc xóa lượt lấy nước.
                </span>
              </div>
            ) : (
              <form
                onSubmit={handleFormSubmit}
                className="grid grid-cols-1 gap-3 rounded-xl border border-sky-200/80 bg-sky-50/50 p-3.5 sm:grid-cols-12 dark:border-sky-900/60 dark:bg-sky-950/25"
              >
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Người lấy
                  </label>
                  <select
                    value={selectedMember}
                    onChange={(e) => setSelectedMember(e.target.value as 'Minh' | 'Trọng')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {WATER_MANAGERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Ngày lấy (dd/mm/yyyy)
                  </label>
                  <div className="mt-1">
                    <ViDateInput
                      value={date}
                      onChange={setDate}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Số bình
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={bottles}
                    onChange={(e) => setBottles(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="flex items-end sm:col-span-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-700"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    <span>Thêm lượt</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Water Log List */}
        {monthLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400 dark:border-slate-800">
            Chưa có lượt lấy nước nào trong {month.monthLabel}.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {monthLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                        log.member === 'Minh'
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                          : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300'
                      }`}
                    >
                      {log.member}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {log.bottles} bình
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Ngày lấy: {formatIsoToFullVi(log.date)}
                  </p>
                </div>

                {canManage && !isLocked && (
                  <button
                    type="button"
                    disabled={deletingId === log.id}
                    onClick={() => handleDelete(log.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    title="Xóa lượt lấy nước này"
                    aria-label="Xóa lượt lấy nước"
                  >
                    {deletingId === log.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
