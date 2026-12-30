import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Droplets,
  Loader2,
  Send,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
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

  const statusBadge =
    myRow.paymentStatus === 'Đã đóng' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Đã đóng
      </span>
    ) : myRow.paymentStatus === 'Chờ xác nhận' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
        <Clock className="h-3.5 w-3.5" />
        Chờ xác nhận
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Chưa đóng
      </span>
    );

  return (
    <section className="space-y-4">
      {/* Personal Highlight Card */}
      <div className="relative overflow-hidden rounded-2xl border border-teal-200/90 bg-gradient-to-br from-teal-50 via-white to-emerald-50/70 p-5 shadow-xs dark:border-teal-800/70 dark:from-teal-950/50 dark:via-slate-900 dark:to-emerald-950/30">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-teal-600 px-2 py-0.5 text-xs font-bold text-white">
                {currentUser}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Số tiền cần đóng — {month.monthLabel}
              </span>
              {statusBadge}
              {myRow.customFlags.any && (
                <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                  CT tùy chỉnh
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <p className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {formatVnd(myRow.total)}
              </p>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Ở {myRow.daysStayed}/{month.defaultDays} ngày
                {showAbsentInfo && myRow.absentDatesText
                  ? ` · Vắng: ${myRow.absentDatesText}`
                  : ''}
              </span>
            </div>

            {myRow.paymentReportedAt && myRow.paymentStatus !== 'Chưa đóng' && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Báo chuyển khoản lúc: {formatTimestampDisplay(myRow.paymentReportedAt)}
              </p>
            )}

            {/* Quick Breakdown Pills */}
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-lg bg-white/90 px-2.5 py-1 text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700">
                Điện nước: <strong>{formatVnd(myRow.electricityWater)}</strong>
              </span>
              <span className="rounded-lg bg-white/90 px-2.5 py-1 text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700">
                Wifi: <strong>{formatVnd(myRow.wifi)}</strong>
              </span>
              <span className="rounded-lg bg-white/90 px-2.5 py-1 text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700">
                Vệ sinh: <strong>{formatVnd(myRow.cleaning)}</strong>
              </span>
              <span className="rounded-lg bg-white/90 px-2.5 py-1 text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700">
                Nước uống:{' '}
                <strong
                  className={
                    myRow.water < 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : ''
                  }
                >
                  {formatVnd(myRow.water, { showPlus: myRow.water > 0 })}
                </strong>
              </span>
            </div>
          </div>

          {/* Quick Actions for Current Member */}
          <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-stretch">
            <button
              type="button"
              disabled={isLocked}
              onClick={onOpenDatePicker}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-teal-500 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-400"
              title={
                isLocked
                  ? 'Tháng đã khóa sổ — không thể chỉnh sửa ngày vắng'
                  : 'Mở lịch chọn ngày vắng của bạn'
              }
            >
              <CalendarDays className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>Chỉnh ngày vắng</span>
            </button>

            {myRow.paymentStatus !== 'Đã đóng' && (
              <button
                type="button"
                disabled={isSubmittingPayment}
                onClick={onTogglePayment}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition disabled:opacity-60 ${
                  myRow.paymentStatus === 'Chờ xác nhận'
                    ? 'border border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-200'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {isSubmittingPayment ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {myRow.paymentStatus === 'Chờ xác nhận'
                    ? 'Hủy báo chuyển khoản'
                    : 'Đã chuyển khoản'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Room-Wide KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <span>Điện, nước</span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {formatVnd(month.electricityWaterFee)}
          </p>
          <p className="text-[11px] text-slate-400">
            Tổng {computed.totalDays} ngày ở
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Wifi className="h-3.5 w-3.5 text-indigo-500" />
            <span>Wifi</span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {formatVnd(month.wifiFee)}
          </p>
          <p className="text-[11px] text-slate-400">
            Mặc định {month.defaultWifiDays} ngày
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
            <span>Vệ sinh</span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {formatVnd(month.cleaningFee)}
          </p>
          <p className="text-[11px] text-slate-400">Trừ ứng ở Khang</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Droplets className="h-3.5 w-3.5 text-sky-500" />
            <span>Nước uống</span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {computed.totalBottles} bình
          </p>
          <p className="text-[11px] text-slate-400">
            {formatVnd(month.waterUnitPrice)}/bình · {formatVnd(computed.totalWaterCost)}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:col-span-1 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
            <span>Thanh toán</span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {computed.paidCount}/7 đã đóng
          </p>
          <p className="text-[11px] text-slate-400">
            {computed.pendingCount > 0
              ? `${computed.pendingCount} chờ xác nhận`
              : `${computed.unpaidCount} chưa đóng`}
          </p>
        </div>
      </div>
    </section>
  );
}
