import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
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
    <section className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            {canManage ? 'Quản lý nước uống' : 'Lịch sử nước uống'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)] tabular-nums">
            Tổng{' '}
            <strong className="font-semibold text-[var(--color-foreground)]">
              {totalBottles} bình
            </strong>{' '}
            (Minh: {minhCount} · Trọng: {trongCount}) ·{' '}
            {formatVnd(totalBottles * month.waterUnitPrice)}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            disabled={isLocked || quickAdding}
            onClick={handleQuickAddToday}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-8"
            title={
              isLocked
                ? 'Tháng đã khóa sổ'
                : `Ghi +1 bình cho ${currentUser} ngày ${formatIsoToFullVi(getTodayIso())}`
            }
          >
            {quickAdding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>+1 bình hôm nay</span>
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {canManage && (
          <div className="mb-4">
            {isLocked ? (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 py-2.5 text-xs text-[var(--color-muted-foreground)]">
                {month.monthLabel} đã khóa sổ — không thể thêm hoặc xóa lượt lấy nước.
              </div>
            ) : (
              <form
                onSubmit={handleFormSubmit}
                className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 p-3.5 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                    Người lấy
                  </label>
                  <select
                    value={selectedMember}
                    onChange={(e) => setSelectedMember(e.target.value as 'Minh' | 'Trọng')}
                    className="mt-1 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-2 text-xs font-medium text-[var(--color-foreground)] sm:min-h-9"
                  >
                    {WATER_MANAGERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                    Ngày lấy (dd/mm/yyyy)
                  </label>
                  <div className="mt-1">
                    <ViDateInput
                      value={date}
                      onChange={setDate}
                      className="min-h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-2 text-xs font-medium text-[var(--color-foreground)] sm:min-h-9"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[var(--color-muted-foreground)]">
                    Số bình
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={bottles}
                    onChange={(e) => setBottles(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-2 text-xs font-medium text-[var(--color-foreground)] tabular-nums sm:min-h-9"
                  />
                </div>

                <div className="flex items-end sm:col-span-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] disabled:opacity-55 sm:min-h-9"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Thêm lượt</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-[var(--color-destructive-border)] bg-[var(--color-destructive-tint)] px-3 py-2 text-xs text-[var(--color-destructive)]">
            {error}
          </div>
        )}

        {monthLogs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--color-border)] py-6 text-center text-xs text-[var(--color-muted-foreground)]">
            Chưa có lượt lấy nước nào trong {month.monthLabel}.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {monthLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/50 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--color-foreground)]">
                      {log.member}
                    </span>
                    <span className="rounded bg-[var(--color-accent-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[#047857] tabular-nums dark:text-[#34D399]">
                      {log.bottles} bình
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                    {formatIsoToFullVi(log.date)}
                  </p>
                </div>

                {canManage && !isLocked && (
                  <button
                    type="button"
                    disabled={deletingId === log.id}
                    onClick={() => handleDelete(log.id)}
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-md text-[var(--color-muted-foreground)] transition hover:bg-[var(--color-destructive-tint)] hover:text-[var(--color-destructive)] disabled:opacity-50"
                    title="Xóa lượt lấy nước"
                    aria-label={`Xóa lượt lấy nước của ${log.member} ngày ${formatIsoToFullVi(log.date)}`}
                  >
                    {deletingId === log.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
