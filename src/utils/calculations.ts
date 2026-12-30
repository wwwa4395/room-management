import { ADMIN_MEMBER, isWaterManager } from '../constants/room';
import type {
  ComputedMemberRow,
  ComputedMonthResult,
  CustomFormulaFlags,
  MemberName,
  MonthBlock,
  SheetComputedValues,
  WaterEntry,
} from '../types';
import { parseAbsentRangesText } from './dateUtils';

/**
 * Matches Google Sheets ROUNDUP(value, 0) while preventing floating-point
 * epsilon issues (e.g. 36.00000000000001 rounding up to 37).
 */
export function roundUpSheet(value: number): number {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-9) return 0;
  if (value > 0) {
    return Math.ceil(value - 1e-9);
  }
  return -Math.ceil(Math.abs(value) - 1e-9);
}

function differsFromDefault(sheetVal: number, defaultVal: number): boolean {
  return Math.abs(sheetVal - defaultVal) > 1e-2;
}

/**
 * Computes default-formula values AND reconciles with Google Sheets evaluated values
 * (when `useSheetValues` is true and `sheetComputed` is present) so custom formulas
 * edited manually on Google Sheets are respected and flagged as "CT tùy chỉnh".
 */
export function computeMonth(
  month: MonthBlock,
  waterLogs: WaterEntry[],
  options: { useSheetValues?: boolean } = { useSheetValues: true },
): ComputedMonthResult {
  const useSheet = options.useSheetValues !== false;

  const monthWaterLogs = waterLogs.filter((w) => w.monthLabel === month.monthLabel);
  const bottlesByMember: Record<MemberName, number> = {
    Luân: 0,
    Minh: 0,
    Vĩnh: 0,
    Khang: 0,
    Trọng: 0,
    Thịnh: 0,
    Tiến: 0,
  };

  for (const log of monthWaterLogs) {
    if (log.member in bottlesByMember) {
      bottlesByMember[log.member] += Number(log.bottles) || 0;
    }
  }

  const totalDays = month.members.reduce((sum, m) => sum + (Number(m.daysStayed) || 0), 0);
  const totalWifiDays = month.members.reduce((sum, m) => sum + (Number(m.wifiDays) || 0), 0);

  const defaultTotalBottles =
    (bottlesByMember['Minh'] || 0) + (bottlesByMember['Trọng'] || 0);

  // If Sheet has evaluated bottles, compute sheet total bottles too for display consistency
  const sheetTotalBottles = month.members.reduce(
    (sum, m) => sum + (m.sheetComputed ? m.sheetComputed.waterBottles : bottlesByMember[m.name] || 0),
    0,
  );
  const totalBottles = useSheet && month.members.some((m) => m.sheetComputed)
    ? sheetTotalBottles
    : defaultTotalBottles;

  const totalWaterCost = totalBottles * month.waterUnitPrice;
  const perBottleShare = month.waterUnitPrice / 5;

  let sumElectricityWater = 0;
  let sumWifi = 0;
  let sumWater = 0;
  let sumCleaning = 0;
  let sumTotal = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let unpaidCount = 0;
  let hasAnyCustomFormula = false;

  const rows: ComputedMemberRow[] = month.members.map((member) => {
    const days = Number(member.daysStayed) || 0;
    const wifiDays = Number(member.wifiDays) || 0;
    const defaultBottles = isWaterManager(member.name) ? bottlesByMember[member.name] || 0 : 0;

    const defaultElectricityWater =
      totalDays === 0 ? 0 : roundUpSheet((month.electricityWaterFee * days) / totalDays);
    const defaultWifi =
      totalWifiDays === 0 ? 0 : roundUpSheet((month.wifiFee * wifiDays) / totalWifiDays);
    const defaultCleaningBase = roundUpSheet(month.cleaningFee / 7);
    const defaultCleaning =
      member.name === ADMIN_MEMBER
        ? defaultCleaningBase - month.cleaningFee
        : defaultCleaningBase;
    const defaultWater = isWaterManager(member.name)
      ? -(defaultBottles * month.waterUnitPrice)
      : defaultTotalBottles * perBottleShare;
    const defaultTotal =
      defaultElectricityWater + defaultWifi + defaultCleaning + defaultWater;

    const defaultValues: SheetComputedValues = {
      electricityWater: defaultElectricityWater,
      wifi: defaultWifi,
      waterBottles: defaultBottles,
      water: defaultWater,
      cleaning: defaultCleaning,
      total: defaultTotal,
    };

    const sc = useSheet ? member.sheetComputed : undefined;

    const electricityWater = sc ? sc.electricityWater : defaultValues.electricityWater;
    const wifi = sc ? sc.wifi : defaultValues.wifi;
    const waterBottles = sc ? sc.waterBottles : defaultValues.waterBottles;
    const water = sc ? sc.water : defaultValues.water;
    const cleaning = sc ? sc.cleaning : defaultValues.cleaning;
    const total = sc ? sc.total : defaultValues.total;

    const customFlags: CustomFormulaFlags = sc
      ? {
          electricityWater: differsFromDefault(sc.electricityWater, defaultValues.electricityWater),
          wifi: differsFromDefault(sc.wifi, defaultValues.wifi),
          waterBottles: differsFromDefault(sc.waterBottles, defaultValues.waterBottles),
          water: differsFromDefault(sc.water, defaultValues.water),
          cleaning: differsFromDefault(sc.cleaning, defaultValues.cleaning),
          total: differsFromDefault(sc.total, defaultValues.total),
          any: false,
        }
      : {
          electricityWater: false,
          wifi: false,
          waterBottles: false,
          water: false,
          cleaning: false,
          total: false,
          any: false,
        };

    customFlags.any =
      customFlags.electricityWater ||
      customFlags.wifi ||
      customFlags.waterBottles ||
      customFlags.water ||
      customFlags.cleaning ||
      customFlags.total;

    if (customFlags.any) {
      hasAnyCustomFormula = true;
    }

    sumElectricityWater += electricityWater;
    sumWifi += wifi;
    sumWater += water;
    sumCleaning += cleaning;
    sumTotal += total;

    if (member.paymentStatus === 'Đã đóng') paidCount++;
    else if (member.paymentStatus === 'Chờ xác nhận') pendingCount++;
    else unpaidCount++;

    const absentDates = parseAbsentRangesText(member.absentDatesText, month.monthLabel, {
      dateRangeStart: month.dateRangeStart,
      dateRangeEnd: month.dateRangeEnd,
    });

    return {
      name: member.name,
      daysStayed: days,
      absentDatesText: member.absentDatesText,
      absentDates,
      wifiDays,
      paymentStatus: member.paymentStatus,
      paymentReportedAt: member.paymentReportedAt,
      electricityWater,
      wifi,
      waterBottles,
      water,
      cleaning,
      total,
      defaultValues,
      customFlags,
    };
  });

  return {
    monthLabel: month.monthLabel,
    totalDays,
    totalWifiDays,
    totalBottles,
    totalWaterCost,
    perBottleShare,
    sumElectricityWater,
    sumWifi,
    sumWater,
    sumCleaning,
    sumTotal,
    paidCount,
    pendingCount,
    unpaidCount,
    hasAnyCustomFormula,
    rows,
  };
}

/**
 * Formats a value stored in "nghìn đồng" (thousands of VND) into clear VND display:
 * e.g. 168 -> "168.000đ", 622.828 -> "622.828đ", -75 -> "-75.000đ".
 */
export function formatVnd(
  valueInThousands: number,
  options: { showPlus?: boolean } = {},
): string {
  const dong = Math.round((Number(valueInThousands) || 0) * 1000);
  const absFormatted = Math.abs(dong).toLocaleString('vi-VN');
  if (dong < 0) return `-${absFormatted}đ`;
  if (dong > 0 && options.showPlus) return `+${absFormatted}đ`;
  return `${absFormatted}đ`;
}

/**
 * Formats raw Sheet unit (nghìn đồng) cleanly without trailing noise.
 */
export function formatSheetNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

/**
 * Generates a neat, chat-ready Vietnamese summary for group messaging (Zalo / Messenger).
 */
export function generateSummaryText(
  month: MonthBlock,
  computed: ComputedMonthResult,
): string {
  const lines: string[] = [];
  const lockTag = month.status === 'Đã khóa sổ' ? ' [Đã khóa sổ]' : '';
  lines.push(`📋 PHÒNG 1204 — ${month.monthLabel.toUpperCase()}${lockTag}`);
  lines.push('────────────────────');
  lines.push(`⚡ Điện, nước: ${formatVnd(month.electricityWaterFee)} (tổng ${computed.totalDays} ngày ở)`);
  lines.push(`📶 Wifi: ${formatVnd(month.wifiFee)}`);
  lines.push(`🧹 Vệ sinh: ${formatVnd(month.cleaningFee)} (Khang ứng)`);
  lines.push(
    `💧 Nước uống: ${computed.totalBottles} bình × ${formatVnd(month.waterUnitPrice)} = ${formatVnd(computed.totalWaterCost)}`,
  );
  lines.push('────────────────────');
  lines.push('💵 CHI TIẾT TỪNG THÀNH VIÊN:');

  for (const row of computed.rows) {
    const statusIcon =
      row.paymentStatus === 'Đã đóng'
        ? '✅ Đã đóng'
        : row.paymentStatus === 'Chờ xác nhận'
          ? '⏳ Chờ xác nhận'
          : '⬜ Chưa đóng';

    let dayNote = '';
    if (row.daysStayed !== month.defaultDays) {
      dayNote = row.absentDatesText
        ? ` | ở ${row.daysStayed}/${month.defaultDays} ngày (vắng: ${row.absentDatesText})`
        : ` | ở ${row.daysStayed}/${month.defaultDays} ngày`;
    }

    const customNote = row.customFlags.any ? ' [CT tùy chỉnh]' : '';
    lines.push(`• ${row.name}: ${formatVnd(row.total)}${dayNote}${customNote} — ${statusIcon}`);
  }

  lines.push('────────────────────');
  lines.push(
    `📊 Tiến độ: ${computed.paidCount}/7 đã đóng` +
      (computed.pendingCount > 0 ? `, ${computed.pendingCount} chờ xác nhận` : ''),
  );

  return lines.join('\n');
}
