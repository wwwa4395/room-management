export type MemberName =
  | 'Luân'
  | 'Minh'
  | 'Vĩnh'
  | 'Khang'
  | 'Trọng'
  | 'Thịnh'
  | 'Tiến';

export type PaymentStatus = 'Chưa đóng' | 'Chờ xác nhận' | 'Đã đóng';

export type MonthStatus = 'Đang mở' | 'Đã khóa sổ';

export interface SheetComputedValues {
  electricityWater: number;
  wifi: number;
  waterBottles: number;
  water: number;
  cleaning: number;
  total: number;
}

export interface MemberMonthData {
  name: MemberName;
  daysStayed: number;
  absentDatesText: string; // Human-readable string e.g. "03/12–05/12, 12/12"
  wifiDays: number;
  paymentStatus: PaymentStatus;
  paymentReportedAt: string; // Timestamp string or ""
  /** Values evaluated by Google Sheets formulas (via getValues()). Undefined in pure draft mode. */
  sheetComputed?: SheetComputedValues;
}

export interface MonthBlock {
  monthLabel: string; // e.g. "Tháng 12/2026"
  status: MonthStatus;
  defaultDays: number;
  defaultWifiDays: number;
  cleaningFee: number; // nghìn đồng
  electricityWaterFee: number; // nghìn đồng
  wifiFee: number; // nghìn đồng
  waterUnitPrice: number; // nghìn đồng / bình
  /** Giới hạn Date Picker ngày vắng (YYYY-MM-DD) */
  dateRangeStart: string;
  dateRangeEnd: string;
  /** Ghi chú chung của quản lý cho cả tháng */
  monthNote: string;
  /** Ghi chú riêng của quản lý cho từng thành viên */
  memberNotes: Record<MemberName, string>;
  members: MemberMonthData[];
}

export interface WaterEntry {
  id: string;
  monthLabel: string;
  date: string; // YYYY-MM-DD
  member: 'Minh' | 'Trọng';
  bottles: number;
  updatedAt: string;
}

export interface AuditLogEntry {
  timestamp: string;
  monthLabel: string;
  actor: string;
  category: string;
  oldValue: string;
  newValue: string;
}

export interface AppDatabase {
  months: MonthBlock[];
  waterLogs: WaterEntry[];
  auditLogs: AuditLogEntry[];
}

export interface CustomFormulaFlags {
  electricityWater: boolean;
  wifi: boolean;
  waterBottles: boolean;
  water: boolean;
  cleaning: boolean;
  total: boolean;
  any: boolean;
}

export interface ComputedMemberRow {
  name: MemberName;
  daysStayed: number;
  absentDatesText: string;
  absentDates: string[];
  wifiDays: number;
  paymentStatus: PaymentStatus;
  paymentReportedAt: string;
  electricityWater: number;
  wifi: number;
  waterBottles: number;
  water: number;
  cleaning: number;
  total: number;
  defaultValues: SheetComputedValues;
  customFlags: CustomFormulaFlags;
}

export interface ComputedMonthResult {
  monthLabel: string;
  totalDays: number;
  totalWifiDays: number;
  totalBottles: number;
  totalWaterCost: number;
  perBottleShare: number;
  sumElectricityWater: number;
  sumWifi: number;
  sumWater: number;
  sumCleaning: number;
  sumTotal: number;
  paidCount: number;
  pendingCount: number;
  unpaidCount: number;
  hasAnyCustomFormula: boolean;
  rows: ComputedMemberRow[];
}

export interface BillsInput {
  cleaningFee: number;
  electricityWaterFee: number;
  wifiFee: number;
  waterUnitPrice: number;
  defaultDays: number;
  defaultWifiDays: number;
}

export interface CreateMonthPayload extends BillsInput {
  monthLabel: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  actor: string;
  adminKey: string;
}

export interface DateRangeInput {
  dateRangeStart: string;
  dateRangeEnd: string;
  pruneOutOfRange?: boolean;
  applyAsDefaultDays?: boolean;
}

export interface NotesInput {
  monthNote: string;
  memberNotes: Record<MemberName, string>;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}
