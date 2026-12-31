import { useState } from 'react';
import { Check, ChevronDown, Copy, LayoutGrid, Loader2, Table2 } from 'lucide-react';
import { ADMIN_MEMBER, isWaterManager } from '../constants/room';
import type { ComputedMemberRow, ComputedMonthResult, MemberName, MonthBlock } from '../types';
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
      title={`Công thức mặc định: ${formatVnd(defaultVal)} — đang hiển thị số liệu từ Google Sheets.`}
      className="mt-0.5 inline-block rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-muted-foreground)]"
    >
      CT tùy chỉnh
    </span>
  );
}

function StatusBadge({ status }: { status: ComputedMemberRow['paymentStatus'] }) {
  if (status === 'Đã đóng') {
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--color-accent-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[#047857] dark:text-[#34D399]">
        Đã đóng
      </span>
    );
  }
  if (status === 'Chờ xác nhận') {
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--color-warning-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-warning)]">
        Chờ xác nhận
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-muted-foreground)]">
      Chưa đóng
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
  const [mobileView, setMobileView] = useState<'cards' | 'table'>('cards');
  const [expandedMember, setExpandedMember] = useState<MemberName | null>(currentUser);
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
    <section className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
      {/* Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            Bảng chia tiền — {month.monthLabel}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)] tabular-nums">
            Mặc định {month.defaultDays} ngày ở · Đơn vị hiển thị: VNĐ
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile Cards / Table Toggle */}
          <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] p-0.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileView('cards')}
              className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mobileView === 'cards'
                  ? 'bg-[var(--color-card)] text-[var(--color-foreground)]'
                  : 'text-[var(--color-muted-foreground)]'
              }`}
              aria-label="Xem dạng thẻ"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thẻ</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('table')}
              className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mobileView === 'table'
                  ? 'bg-[var(--color-card)] text-[var(--color-foreground)]'
                  : 'text-[var(--color-muted-foreground)]'
              }`}
              aria-label="Xem dạng bảng"
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bảng</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              copied
                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                : 'border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:border-[var(--color-secondary)]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" aria-hidden="true" />
                <span>Sao chép tóm tắt</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Draft Mode Banner */}
      {isDraftPreview && (
        <div className="border-b border-[var(--color-border)] bg-[var(--color-warning-tint)] px-4 py-2 text-xs text-[var(--color-warning)] sm:px-5">
          Đang xem ước tính nháp theo công thức mặc định — bấm <strong>Lưu hóa đơn</strong> để cập nhật lên Google Sheets.
        </div>
      )}

      {/* Custom Formula Banner */}
      {computed.hasAnyCustomFormula && !isDraftPreview && (
        <div className="border-b border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-2 text-xs text-[var(--color-muted-foreground)] sm:px-5">
          Một số ô có công thức sửa tay trên Google Sheets (<strong>CT tùy chỉnh</strong>) — đang hiển thị đúng số liệu thực tế từ Sheet.
        </div>
      )}

      {/* ================================================================ */}
      {/* MOBILE CARD LIST (No horizontal scroll on < 768px)               */}
      {/* ================================================================ */}
      {mobileView === 'cards' && (
        <div className="divide-y divide-[var(--color-divider)] md:hidden">
          {computed.rows.map((row) => {
            const isMe = row.name === currentUser;
            const isAdminRow = row.name === ADMIN_MEMBER;
            const isWaterMgr = isWaterManager(row.name);
            const showAbsentRow = row.daysStayed !== month.defaultDays;
            const isRowBusy = busyMember === row.name;
            const isExpanded = expandedMember === row.name;

            return (
              <div
                key={row.name}
                className={`p-4 transition-colors ${
                  isMe ? 'bg-[var(--table-row-highlight)]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMember((prev) => (prev === row.name ? null : row.name))
                    }
                    className="flex flex-1 items-start justify-between gap-2 text-left"
                    aria-expanded={isExpanded}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--color-foreground)]">
                          {row.name}
                        </span>
                        {isMe && (
                          <span className="rounded bg-[var(--color-primary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-on-primary)]">
                            Bạn
                          </span>
                        )}
                        <StatusBadge status={row.paymentStatus} />
                      </div>

                      <p className="mt-1 text-xs text-[var(--color-muted-foreground)] tabular-nums">
                        Ở {row.daysStayed}/{month.defaultDays} ngày
                        {isAdminRow ? ' · Quản lý' : isWaterMgr ? ` · ${row.waterBottles} bình` : ''}
                      </p>

                      {showAbsentRow && (
                        <p className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)]">
                          Vắng:{' '}
                          <span className="text-[var(--color-foreground)]">
                            {row.absentDatesText
                              ? row.absentDatesText
                              : `${Math.max(0, month.defaultDays - row.daysStayed)} ngày`}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="text-right">
                        <div className="text-base font-bold text-[var(--color-foreground)] tabular-nums">
                          {formatVnd(row.total)}
                        </div>
                        {row.customFlags.any && (
                          <CustomTag defaultVal={row.defaultValues.total} />
                        )}
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-[var(--color-muted-foreground)] transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </div>

                {/* Expanded item breakdown */}
                {isExpanded && (
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/70 p-3 text-xs tabular-nums">
                    <div>
                      <span className="text-[11px] text-[var(--color-muted-foreground)]">
                        Điện, nước
                      </span>
                      <div className="font-semibold text-[var(--color-foreground)]">
                        {formatVnd(row.electricityWater)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--color-muted-foreground)]">
                        Wifi
                      </span>
                      <div className="font-semibold text-[var(--color-foreground)]">
                        {formatVnd(row.wifi)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--color-muted-foreground)]">
                        Vệ sinh
                      </span>
                      <div
                        className={`font-semibold ${
                          row.cleaning < 0
                            ? 'text-[#047857] dark:text-[#34D399]'
                            : 'text-[var(--color-foreground)]'
                        }`}
                      >
                        {formatVnd(row.cleaning)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--color-muted-foreground)]">
                        Nước uống
                      </span>
                      <div
                        className={`font-semibold ${
                          row.water < 0
                            ? 'text-[#047857] dark:text-[#34D399]'
                            : 'text-[var(--color-foreground)]'
                        }`}
                      >
                        {formatVnd(row.water, { showPlus: row.water > 0 })}
                      </div>
                    </div>
                    {row.paymentReportedAt && row.paymentStatus !== 'Chưa đóng' && (
                      <div className="col-span-2 border-t border-[var(--color-divider)] pt-2 text-[11px] text-[var(--color-muted-foreground)]">
                        Báo CK: {formatTimestampDisplay(row.paymentReportedAt)}
                      </div>
                    )}
                  </div>
                )}

                {/* Touch-friendly row actions */}
                {((isMe && (!isLocked || row.paymentStatus !== 'Đã đóng')) ||
                  isAdminUnlocked) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {isMe && !isLocked && (
                      <button
                        type="button"
                        onClick={onOpenDatePicker}
                        className="inline-flex min-h-10 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] transition hover:border-[var(--color-secondary)]"
                      >
                        Sửa ngày ở
                      </button>
                    )}

                    {isMe && row.paymentStatus !== 'Đã đóng' && (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={onToggleOwnPayment}
                        className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                          row.paymentStatus === 'Chờ xác nhận'
                            ? 'border border-[var(--color-warning-border)] bg-[var(--color-warning-tint)] text-[var(--color-warning)]'
                            : 'bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]'
                        }`}
                      >
                        {isRowBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {row.paymentStatus === 'Chờ xác nhận'
                          ? 'Hủy báo CK'
                          : 'Đã chuyển khoản'}
                      </button>
                    )}

                    {isAdminUnlocked && row.paymentStatus !== 'Đã đóng' && (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => onAdminConfirmPayment(row.name, true)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
                      >
                        {isRowBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Xác nhận
                      </button>
                    )}

                    {isAdminUnlocked && row.paymentStatus !== 'Chưa đóng' && (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => onAdminConfirmPayment(row.name, false)}
                        className="inline-flex min-h-10 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] transition hover:border-[var(--color-destructive-border)] hover:text-[var(--color-destructive)] disabled:opacity-50"
                      >
                        Hủy XN
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Mobile Summary Footer */}
          <div className="flex items-center justify-between bg-[var(--table-header-bg)] px-4 py-3 text-xs font-semibold tabular-nums">
            <span className="text-[var(--color-muted-foreground)] uppercase">
              Tổng ({computed.totalDays} ngày · {computed.paidCount}/7 đã đóng)
            </span>
            <span className="text-sm text-[#047857] dark:text-[#34D399]">
              {formatVnd(computed.sumTotal)}
            </span>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* DESKTOP TABLE (and optional mobile Table toggle)                 */}
      {/* ================================================================ */}
      <div className={`overflow-x-auto ${mobileView === 'cards' ? 'hidden md:block' : 'block'}`}>
        <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--table-header-bg)] text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase">
              <th className="sticky left-0 z-10 bg-[var(--table-header-bg)] px-4 py-3 sm:px-5">
                Thành viên
              </th>
              <th className="px-3 py-3">Số ngày ở</th>
              <th className="px-3 py-3 text-right">Điện, nước</th>
              <th className="px-3 py-3 text-right">Wifi</th>
              <th className="px-3 py-3 text-right">Vệ sinh</th>
              <th className="px-3 py-3 text-right">Nước uống</th>
              <th className="px-3 py-3 text-right">Tổng đóng</th>
              <th className="px-4 py-3 text-right sm:px-5">Thanh toán</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--color-divider)]">
            {computed.rows.map((row) => {
              const isMe = row.name === currentUser;
              const isAdminRow = row.name === ADMIN_MEMBER;
              const isWaterMgr = isWaterManager(row.name);
              const showAbsentRow = row.daysStayed !== month.defaultDays;
              const isRowBusy = busyMember === row.name;

              const rowBg = isMe
                ? 'bg-[var(--table-row-highlight)]'
                : 'hover:bg-[var(--table-row-hover)]';
              const stickyBg = isMe
                ? 'bg-[#EFF6FF] dark:bg-[#19284C]'
                : 'bg-[var(--color-card)]';

              return (
                <tr key={row.name} className={`transition-colors ${rowBg}`}>
                  <td
                    className={`sticky left-0 z-10 px-4 py-3.5 align-top sm:px-5 ${stickyBg}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[var(--color-foreground)]">
                        {row.name}
                      </span>
                      {isMe && (
                        <span className="rounded bg-[var(--color-primary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-on-primary)]">
                          Bạn
                        </span>
                      )}
                    </div>
                    {(isAdminRow || isWaterMgr) && (
                      <div className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                        {isAdminRow ? 'Quản lý' : `${row.waterBottles} bình nước`}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-3.5 align-top tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-[var(--color-foreground)]">
                        {row.daysStayed}
                      </span>
                      <span className="text-xs text-[var(--color-muted-foreground)]">
                        /{month.defaultDays}
                      </span>
                      {isMe && !isLocked && (
                        <button
                          type="button"
                          onClick={onOpenDatePicker}
                          className="ml-1 rounded-md border border-[var(--color-primary-border)] bg-[var(--color-primary-tint)] px-2 py-0.5 text-[11px] font-medium text-[#1E40AF] transition hover:opacity-85 dark:text-[#93C5FD]"
                        >
                          Sửa
                        </button>
                      )}
                    </div>

                    {showAbsentRow && (
                      <div className="mt-1 max-w-[200px] text-[11px] leading-snug text-[var(--color-muted-foreground)]">
                        Vắng:{' '}
                        <span className="text-[var(--color-foreground)]">
                          {row.absentDatesText
                            ? row.absentDatesText
                            : `${Math.max(0, month.defaultDays - row.daysStayed)} ngày`}
                        </span>
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-3.5 text-right align-top text-[var(--color-foreground)] tabular-nums">
                    <div>{formatVnd(row.electricityWater)}</div>
                    {row.customFlags.electricityWater && (
                      <CustomTag defaultVal={row.defaultValues.electricityWater} />
                    )}
                  </td>

                  <td className="px-3 py-3.5 text-right align-top text-[var(--color-foreground)] tabular-nums">
                    <div>{formatVnd(row.wifi)}</div>
                    {row.wifiDays !== month.defaultWifiDays && (
                      <div className="text-[11px] text-[var(--color-muted-foreground)]">
                        {row.wifiDays} ngày
                      </div>
                    )}
                    {row.customFlags.wifi && (
                      <CustomTag defaultVal={row.defaultValues.wifi} />
                    )}
                  </td>

                  <td className="px-3 py-3.5 text-right align-top tabular-nums">
                    <div
                      className={
                        row.cleaning < 0
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-[var(--color-foreground)]'
                      }
                    >
                      {formatVnd(row.cleaning)}
                    </div>
                    {isAdminRow && !row.customFlags.cleaning && (
                      <div className="text-[11px] text-[var(--color-muted-foreground)]">
                        đã trừ ứng {formatVnd(month.cleaningFee)}
                      </div>
                    )}
                    {row.customFlags.cleaning && (
                      <CustomTag defaultVal={row.defaultValues.cleaning} />
                    )}
                  </td>

                  <td className="px-3 py-3.5 text-right align-top tabular-nums">
                    <div
                      className={
                        row.water < 0
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-[var(--color-foreground)]'
                      }
                    >
                      {formatVnd(row.water, { showPlus: row.water > 0 })}
                    </div>
                    <div className="text-[11px] text-[var(--color-muted-foreground)]">
                      {isWaterMgr
                        ? `lấy ${row.waterBottles} bình`
                        : `${computed.totalBottles} × ${formatVnd(computed.perBottleShare)}`}
                    </div>
                    {row.customFlags.water && (
                      <CustomTag defaultVal={row.defaultValues.water} />
                    )}
                  </td>

                  <td className="px-3 py-3.5 text-right align-top tabular-nums">
                    <div className="text-sm font-semibold text-[var(--color-foreground)]">
                      {formatVnd(row.total)}
                    </div>
                    {row.customFlags.total && (
                      <CustomTag defaultVal={row.defaultValues.total} />
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-right align-top sm:px-5">
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusBadge status={row.paymentStatus} />

                      {row.paymentReportedAt && row.paymentStatus !== 'Chưa đóng' && (
                        <span className="text-[10px] text-[var(--color-muted-foreground)] tabular-nums">
                          {formatTimestampDisplay(row.paymentReportedAt)}
                        </span>
                      )}

                      <div className="flex flex-wrap justify-end gap-1">
                        {isMe && row.paymentStatus !== 'Đã đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={onToggleOwnPayment}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                              row.paymentStatus === 'Chờ xác nhận'
                                ? 'border border-[var(--color-warning-border)] bg-[var(--color-warning-tint)] text-[var(--color-warning)] hover:opacity-90'
                                : 'bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]'
                            }`}
                          >
                            {isRowBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                            {row.paymentStatus === 'Chờ xác nhận'
                              ? 'Hủy báo CK'
                              : 'Đã chuyển khoản'}
                          </button>
                        )}

                        {isAdminUnlocked && row.paymentStatus !== 'Đã đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => onAdminConfirmPayment(row.name, true)}
                            className="inline-flex items-center gap-1 rounded-md bg-[var(--color-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-on-accent)] transition hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
                          >
                            {isRowBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                            Xác nhận
                          </button>
                        )}

                        {isAdminUnlocked && row.paymentStatus !== 'Chưa đóng' && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => onAdminConfirmPayment(row.name, false)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-transparent px-2 py-1 text-[11px] font-medium text-[var(--color-muted-foreground)] transition hover:border-[var(--color-destructive-border)] hover:text-[var(--color-destructive)] disabled:opacity-50"
                            title="Trả trạng thái về Chưa đóng"
                          >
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

          <tfoot>
            <tr className="border-t border-[var(--color-border)] bg-[var(--table-header-bg)] text-xs font-semibold text-[var(--color-foreground)] tabular-nums">
              <td className="sticky left-0 z-10 bg-[var(--table-header-bg)] px-4 py-3 text-[11px] tracking-wider text-[var(--color-muted-foreground)] uppercase sm:px-5">
                Tổng cộng
              </td>
              <td className="px-3 py-3">{computed.totalDays} ngày</td>
              <td className="px-3 py-3 text-right">
                {formatVnd(computed.sumElectricityWater)}
              </td>
              <td className="px-3 py-3 text-right">{formatVnd(computed.sumWifi)}</td>
              <td className="px-3 py-3 text-right">{formatVnd(computed.sumCleaning)}</td>
              <td className="px-3 py-3 text-right">{formatVnd(computed.sumWater)}</td>
              <td className="px-3 py-3 text-right text-sm text-[#047857] dark:text-[#34D399]">
                {formatVnd(computed.sumTotal)}
              </td>
              <td className="px-4 py-3 text-right font-medium text-[var(--color-muted-foreground)] sm:px-5">
                {computed.paidCount}/7 đã đóng
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
