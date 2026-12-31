import { CalendarDays, CheckCircle2, Loader2 } from 'lucide-react';
import type { ComputedMonthResult, MemberName, MonthBlock } from '../types';
import { formatVnd } from '../utils/calculations';
import { formatTimestampDisplay } from '../utils/dateUtils';

interface MemberSummaryCardProps {
  month: MonthBlock;
  computed: ComputedMonthResult;
  currentUser: MemberName;
  onOpenDatePicker: () => void;
  onTogglePayment: () => Promise<void>;
  isSubmittingPayment: boolean;
}

export function MemberSummaryCard({
  month,
  computed,
  currentUser,
  onOpenDatePicker,
  onTogglePayment,
  isSubmittingPayment,
}: MemberSummaryCardProps) {
  const myRow = computed.rows.find((r) => r.name === currentUser);
  if (!myRow) return null;

  const isLocked = month.status === 'Đã khóa sổ';
  const showAbsentInfo = myRow.daysStayed !== month.defaultDays;

  const paidPct = Math.round((computed.paidCount / 7) * 100);
  const pendingPct = Math.round((computed.pendingCount / 7) * 100);

  const statusPill =
    myRow.paymentStatus === 'Đã đóng' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[#047857] dark:text-[#34D399]">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Đã đóng
      </span>
    ) : myRow.paymentStatus === 'Chờ xác nhận' ? (
      <span className="inline-flex items-center rounded-full bg-[var(--color-warning-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-warning)]">
        Chờ xác nhận
      </span>
    ) : (
      <span className="inline-flex items-center rounded-full bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-muted-foreground)]">
        Chưa đóng
      </span>
    );

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 7 cols: Personal Balance & Actions Card */}
      <div className="flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:col-span-7">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Khoản cần đóng ·{' '}
                <strong className="font-semibold text-[var(--color-foreground)]">
                  {currentUser}
                </strong>
              </span>
              {statusPill}
              {myRow.customFlags.any && (
                <span className="rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-muted-foreground)]">
                  CT tùy chỉnh
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
              {month.monthLabel}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-3xl font-bold tracking-tight text-[var(--color-foreground)] tabular-nums sm:text-4xl">
              {formatVnd(myRow.total)}
            </p>
            <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
              Ở {myRow.daysStayed}/{month.defaultDays} ngày
              {showAbsentInfo && myRow.absentDatesText
                ? ` · Vắng ${myRow.absentDatesText}`
                : ''}
            </span>
          </div>

          {myRow.paymentReportedAt && myRow.paymentStatus !== 'Chưa đóng' && (
            <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
              Báo chuyển khoản lúc {formatTimestampDisplay(myRow.paymentReportedAt)}
            </p>
          )}

          {/* 4-item Breakdown Row */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/70 px-3 py-2">
              <p className="text-[11px] text-[var(--color-muted-foreground)]">Điện, nước</p>
              <p className="mt-0.5 text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
                {formatVnd(myRow.electricityWater)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/70 px-3 py-2">
              <p className="text-[11px] text-[var(--color-muted-foreground)]">Wifi</p>
              <p className="mt-0.5 text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
                {formatVnd(myRow.wifi)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/70 px-3 py-2">
              <p className="text-[11px] text-[var(--color-muted-foreground)]">Vệ sinh</p>
              <p
                className={`mt-0.5 text-xs font-semibold tabular-nums ${
                  myRow.cleaning < 0
                    ? 'text-[#047857] dark:text-[#34D399]'
                    : 'text-[var(--color-foreground)]'
                }`}
              >
                {formatVnd(myRow.cleaning)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/70 px-3 py-2">
              <p className="text-[11px] text-[var(--color-muted-foreground)]">Nước uống</p>
              <p
                className={`mt-0.5 text-xs font-semibold tabular-nums ${
                  myRow.water < 0
                    ? 'text-[#047857] dark:text-[#34D399]'
                    : 'text-[var(--color-foreground)]'
                }`}
              >
                {formatVnd(myRow.water, { showPlus: myRow.water > 0 })}
              </p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-2">
          {myRow.paymentStatus !== 'Đã đóng' && (
            <button
              type="button"
              disabled={isSubmittingPayment}
              onClick={onTogglePayment}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition disabled:opacity-55 sm:min-h-9 ${
                myRow.paymentStatus === 'Chờ xác nhận'
                  ? 'border border-[var(--color-warning-border)] bg-[var(--color-warning-tint)] text-[var(--color-warning)] hover:opacity-90'
                  : 'bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]'
              }`}
            >
              {isSubmittingPayment && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {myRow.paymentStatus === 'Chờ xác nhận'
                  ? 'Hủy báo chuyển khoản'
                  : 'Đã chuyển khoản'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isLocked}
            onClick={onOpenDatePicker}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-transparent px-3.5 py-2 text-xs font-semibold text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9"
            title={isLocked ? 'Tháng đã khóa sổ' : 'Chọn ngày vắng trên lịch'}
          >
            <CalendarDays className="h-3.5 w-3.5 text-[var(--color-secondary)]" aria-hidden="true" />
            <span>Sửa ngày ở</span>
          </button>
        </div>
      </div>

      {/* Right 5 cols: Room Snapshot + Payment Collection Progress */}
      <div className="flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase">
              Tổng quan phòng
            </h2>
            <span className="text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
              {computed.paidCount}/7 đã đóng
            </span>
          </div>

          {/* 3-segment Collection Progress Bar */}
          <div className="mt-2.5">
            <div
              className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--color-muted)]"
              role="progressbar"
              aria-valuenow={computed.paidCount}
              aria-valuemin={0}
              aria-valuemax={7}
              aria-label={`Đã đóng ${computed.paidCount} trên 7 thành viên`}
            >
              {paidPct > 0 && (
                <div
                  style={{ width: `${paidPct}%` }}
                  className="bg-[var(--color-accent)] transition-all duration-300"
                />
              )}
              {pendingPct > 0 && (
                <div
                  style={{ width: `${pendingPct}%` }}
                  className="bg-[#F59E0B] transition-all duration-300"
                />
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                Đã đóng: {computed.paidCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                Chờ XN: {computed.pendingCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-muted-foreground)]/40" />
                Chưa đóng: {computed.unpaidCount}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Room Bill KPIs */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3 py-2.5">
            <p className="text-[11px] text-[var(--color-muted-foreground)]">Điện, nước</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--color-foreground)] tabular-nums">
              {formatVnd(month.electricityWaterFee)}
            </p>
            <p className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
              {computed.totalDays} ngày ở
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3 py-2.5">
            <p className="text-[11px] text-[var(--color-muted-foreground)]">Wifi</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--color-foreground)] tabular-nums">
              {formatVnd(month.wifiFee)}
            </p>
            <p className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
              MĐ {month.defaultWifiDays} ngày
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3 py-2.5">
            <p className="text-[11px] text-[var(--color-muted-foreground)]">Vệ sinh</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--color-foreground)] tabular-nums">
              {formatVnd(month.cleaningFee)}
            </p>
            <p className="text-[11px] text-[var(--color-muted-foreground)]">
              Khang ứng trước
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-3 py-2.5">
            <p className="text-[11px] text-[var(--color-muted-foreground)]">Nước uống</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--color-foreground)] tabular-nums">
              {computed.totalBottles} bình
            </p>
            <p className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
              {formatVnd(computed.totalWaterCost)} ({formatVnd(month.waterUnitPrice)}/bình)
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
