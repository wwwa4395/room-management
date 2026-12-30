import { useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  Info,
  Loader2,
  Send,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { ADMIN_MEMBER, isWaterManager } from '../constants/room';
import type { ComputedMonthResult, MemberName, MonthBlock } from '../types';
import { formatVnd, generateSummaryText } from '../utils/calculations';
import { formatTimestampDisplay } from '../utils/dateUtils';

interface ExpenseTableProps {
  month: MonthBlock;
  computed: ComputedMonthResult;
  currentUser: MemberName;
  isAdminUnlocked: boolean;
  isDraftPreview: boolean;
  busyMember: MemberName | null;
  onOpenDatePicker: () => void;
  onToggleOwnPayment: () => Promise<void>;
  onAdminConfirmPayment: (member: MemberName, confirmed: boolean) => Promise<void>;
}

function CustomTag({ defaultVal }: { defaultVal: number }) {
  return (
    <span
      title={`Công thức mặc định tính ra ${formatVnd(defaultVal)}, nhưng Google Sheets trả về số khác do Admin sửa tay công thức trên Sheet.`}
      className="ml-1 inline-flex items-center rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-900/50 dark:text-violet-300"
    >
      CT tùy chỉnh
    </span>
  );
}

export function ExpenseTable({
  month,
  computed,
  currentUser,
  isAdminUnlocked,
  isDraftPreview,
  busyMember,
  onOpenDatePicker,
  onToggleOwnPayment,
  onAdminConfirmPayment,
}: ExpenseTableProps) {
  const [copied, setCopied] = useState(false);
  const isLocked = month.status === 'Đã khóa sổ';

  const handleCopySummary = async () => {
    const text = generateSummaryText(month, computed);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Table Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Bảng chia tiền — {month.monthLabel}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đơn vị hiển thị: VNĐ (lưu trên Google Sheets theo đơn vị nghìn đồng) · Mặc định{' '}
            {month.defaultDays} ngày ở
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            copied
              ? 'bg-emerald-600 text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400 hover:bg-white hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Đã sao chép tóm tắt!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Sao chép tóm tắt</span>
            </>
          )}
        </button>
      </div>

      {/* Draft Mode Banner */}
      {isDraftPreview && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:px-5">
          <Info className="h-4 w-4 shrink-0" />
          <span>
            Đang xem ước tính nháp theo công thức mặc định từ hóa đơn đang chỉnh sửa — bấm{' '}
            <strong>Lưu hóa đơn</strong> để ghi dữ liệu lên Google Sheets.
          </span>
        </div>
      )}

      {/* Custom Formula Notice */}
      {computed.hasAnyCustomFormula && !isDraftPreview && (
        <div className="flex items-center gap-2 border-b border-violet-200 bg-violet-50/80 px-4 py-2 text-xs text-violet-800 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-200 sm:px-5">
          <Info className="h-4 w-4 shrink-0" />
          <span>
            Phát hiện ô có <strong>CT tùy chỉnh</strong> trên Google Sheets — bảng đang hiển thị đúng số liệu thực tế từ Sheet.
          </span>
        </div>
      )}

      {/* Responsive Spreadsheet Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 dark:bg-slate-800/95">
                Thành viên
              </th>
              <th className="px-3 py-3">Số ngày ở</th>
              <th className="px-3 py-3 text-right">Điện, nước</th>
              <th className="px-3 py-3 text-right">Wifi</th>
              <th className="px-3 py-3 text-right">Vệ sinh</th>
              <th className="px-3 py-3 text-right">Nước uống</th>
              <th className="px-3 py-3 text-right">Tổng cần đóng</th>
              <th className="px-4 py-3 text-right">Thanh toán</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {computed.rows.map((row) => {
              const isMe = row.name === currentUser;
              const isAdminRow = row.name === ADMIN_MEMBER;
              const isWaterMgr = isWaterManager(row.name);
              const showAbsentRow = row.daysStayed !== month.defaultDays;
              const isRowBusy = busyMember === row.name;

              const rowBg = isMe
                ? 'bg-teal-50/80 dark:bg-teal-950/35'
                : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30';
              const stickyBg = isMe
                ? 'bg-teal-50 dark:bg-teal-950/90'
                : 'bg-white dark:bg-slate-900';

              return (
                <tr key={row.name} className={`transition-colors ${rowBg}`}>
                  {/* Member Name */}
                  <td
                    className={`sticky left-0 z-10 px-4 py-3.5 align-top ${stickyBg}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isMe
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {row.name.charAt(0)}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {row.name}
                          </span>
                          {isMe && (
                            <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              Bạn
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {isAdminRow && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                              <ShieldCheck className="h-3 w-3" />
                              Quản lý
                            </span>
                          )}
                          {isWaterMgr && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400">
                              <Droplets className="h-3 w-3" />
                              {row.waterBottles} bình
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Days Stayed + Conditional Absent Days */}
                  <td className="px-3 py-3.5 align-top">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {row.daysStayed}
                      </span>
                      <span className="text-xs text-slate-400">
                        /{month.defaultDays} ngày
                      </span>
                      {isMe && !isLocked && (
                        <button
                          type="button"
                          onClick={onOpenDatePicker}
                          className="ml-1 inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-800 dark:text-teal-300 dark:hover:bg-teal-950"
                          title="Chọn ngày vắng trên lịch"
                        >
                          <CalendarDays className="h-3 w-3" />
                          Sửa
                        </button>
                      )}
                    </div>

                    {/* ONLY render Ngày vắng when daysStayed !== defaultDays */}
                    {showAbsentRow && (
                      <div className="mt-1 max-w-[210px] rounded-md bg-rose-50 px-2 py-1 text-[11px] leading-snug text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                        <span className="font-semibold">Ngày vắng: </span>
                        {row.absentDatesText
                          ? row.absentDatesText
                          : `${Math.max(0, month.defaultDays - row.daysStayed)} ngày`}
                      </div>
                    )}
                  </td>

                  {/* Electricity & Water */}
                  <td className="px-3 py-3.5 text-right align-top font-medium text-slate-700 dark:text-slate-200">
                    <div>{formatVnd(row.electricityWater)}</div>
                    {row.customFlags.electricityWater && (
                      <CustomTag defaultVal={row.defaultValues.electricityWater} />
                    )}
                  </td>

                  {/* Wifi */}
                  <td className="px-3 py-3.5 text-right align-top font-medium text-slate-700 dark:text-slate-200">
                    <div>{formatVnd(row.wifi)}</div>
                    {row.wifiDays !== month.defaultWifiDays && (
                      <div className="text-[10px] text-slate-400">
                        {row.wifiDays} ngày Wifi
                      </div>
                    )}
                    {row.customFlags.wifi && (
                      <CustomTag defaultVal={row.defaultValues.wifi} />
                    )}
                  </td>

                  {/* Cleaning */}
                  <td className="px-3 py-3.5 text-right align-top font-medium">
                    <div
                      className={
                        row.cleaning < 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }
                    >
                      {formatVnd(row.cleaning)}
                    </div>
                    {isAdminRow && !row.customFlags.cleaning && (
                      <div className="text-[10px] text-slate-400">
                        đã trừ ứng {formatVnd(month.cleaningFee)}
                      </div>
                    )}
                    {row.customFlags.cleaning && (
                      <CustomTag defaultVal={row.defaultValues.cleaning} />
                    )}
                  </td>

                  {/* Drinking Water */}
                  <td className="px-3 py-3.5 text-right align-top font-medium">
                    <div
                      className={
                        row.water < 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }
                    >
                      {formatVnd(row.water, { showPlus: row.water > 0 })}
                    </div>
                    {isWaterMgr ? (
                      <div className="text-[10px] text-slate-400">
                        lấy {row.waterBottles} bình
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400">
                        {computed.totalBottles} × {formatVnd(computed.perBottleShare)}
                      </div>
                    )}
                    {row.customFlags.water && (
                      <CustomTag defaultVal={row.defaultValues.water} />
                    )}
                  </td>

                  {/* Total */}
                  <td className="px-3 py-3.5 text-right align-top">
                    <div className="text-base font-bold text-slate-900 dark:text-white">
                      {formatVnd(row.total)}
                    </div>
                    {row.customFlags.total && (
                      <CustomTag defaultVal={row.defaultValues.total} />
                    )}
                  </td>

                  {/* Payment Status & Actions */}
                  <td className="px-4 py-3.5 text-right align-top">
                    <div className="flex flex-col items-end gap-1.5">
                      {row.paymentStatus === 'Đã đóng' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Đã đóng
                        </span>
                      ) : row.paymentStatus === 'Chờ xác nhận' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                          <Clock className="h-3.5 w-3.5" />
                          Chờ xác nhận
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Chưa đóng
                        </span>
                      )}

                      {row.paymentReportedAt && row.paymentStatus !== 'Chưa đóng' && (
                        <span className="text-[10px] text-slate-400">
                          {formatTimestampDisplay(row.paymentReportedAt)}
                        </span>
                      )}

                      <div className="flex flex-wrap justify-end gap-1">
                        {/* Self payment toggle (always allowed even when month is locked) */}
                        {isMe && row.paymentStatus !== 'Đã đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={onToggleOwnPayment}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                              row.paymentStatus === 'Chờ xác nhận'
                                ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                                : 'bg-teal-600 text-white hover:bg-teal-700'
                            }`}
                          >
                            {isRowBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Send className="h-3 w-3" />
                            )}
                            {row.paymentStatus === 'Chờ xác nhận'
                              ? 'Hủy báo CK'
                              : 'Đã chuyển khoản'}
                          </button>
                        )}

                        {/* Admin confirm / unconfirm buttons (allowed even when month is locked) */}
                        {isAdminUnlocked && row.paymentStatus !== 'Đã đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => onAdminConfirmPayment(row.name, true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {isRowBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            Xác nhận
                          </button>
                        )}

                        {isAdminUnlocked && row.paymentStatus !== 'Chưa đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => onAdminConfirmPayment(row.name, false)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-300"
                            title="Trả trạng thái về Chưa đóng"
                          >
                            <Undo2 className="h-3 w-3" />
                            Hủy XN
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Summary Footer Row */}
          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white">
              <td className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-xs uppercase tracking-wider dark:bg-slate-800">
                Tổng cộng
              </td>
              <td className="px-3 py-3 text-xs">
                {computed.totalDays} ngày
              </td>
              <td className="px-3 py-3 text-right text-xs">
                {formatVnd(computed.sumElectricityWater)}
              </td>
              <td className="px-3 py-3 text-right text-xs">
                {formatVnd(computed.sumWifi)}
              </td>
              <td className="px-3 py-3 text-right text-xs">
                {formatVnd(computed.sumCleaning)}
              </td>
              <td className="px-3 py-3 text-right text-xs">
                {formatVnd(computed.sumWater)}
              </td>
              <td className="px-3 py-3 text-right text-sm text-teal-700 dark:text-teal-300">
                {formatVnd(computed.sumTotal)}
              </td>
              <td className="px-4 py-3 text-right text-xs text-slate-500 dark:text-slate-400">
                {computed.paidCount}/7 đã đóng
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
