import {
  ADMIN_MEMBER,
  createEmptyMemberNotes,
  createInitialSeedDatabase,
  isWaterManager,
  MEMBERS,
} from '../constants/room';
import type {
  ApiResponse,
  AppDatabase,
  AuditLogEntry,
  BillsInput,
  CreateMonthPayload,
  DateRangeInput,
  MemberName,
  MonthBlock,
  NotesInput,
  WaterEntry,
} from '../types';
import {
  countDaysInclusive,
  formatAbsentRanges,
  formatIsoToFullVi,
  formatIsoToShortVi,
  formatNowTimestamp,
  getFallbackDateRangeForMonth,
  isIsoDateInRange,
  parseAbsentRangesText,
  parseIsoDate,
} from '../utils/dateUtils';

const STORAGE_KEY = 'phong1204_mock_db_v2';

export function getAppsScriptUrl(): string {
  return (import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() || '';
}

export function isLiveSyncEnabled(): boolean {
  return Boolean(getAppsScriptUrl());
}

/**
 * Ensures backward compatibility for any MonthBlock returned from legacy sheets
 * or older localStorage snapshots missing dateRangeStart/End or note fields.
 */
function normalizeMonthBlock(raw: MonthBlock): MonthBlock {
  const fallback = getFallbackDateRangeForMonth(raw.monthLabel, raw.defaultDays);
  const validStart =
    raw.dateRangeStart && parseIsoDate(raw.dateRangeStart)
      ? raw.dateRangeStart
      : fallback.dateRangeStart;
  const validEnd =
    raw.dateRangeEnd && parseIsoDate(raw.dateRangeEnd) && raw.dateRangeEnd >= validStart
      ? raw.dateRangeEnd
      : fallback.dateRangeEnd;

  const memberNotes = createEmptyMemberNotes();
  if (raw.memberNotes && typeof raw.memberNotes === 'object') {
    for (const m of MEMBERS) {
      memberNotes[m] = String(raw.memberNotes[m] ?? '');
    }
  }

  return {
    ...raw,
    dateRangeStart: validStart,
    dateRangeEnd: validEnd,
    monthNote: String(raw.monthNote ?? ''),
    memberNotes,
  };
}

// ============================================================================
// MOCK STORAGE HELPERS (dùng khi chưa cấu hình VITE_APPS_SCRIPT_URL)
// ============================================================================

function loadMockDb(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (Array.isArray(parsed.months) && parsed.months.length > 0) {
        return {
          ...parsed,
          months: parsed.months.map(normalizeMonthBlock),
        };
      }
    }
  } catch {
    // fallback to seed
  }
  const seed = createInitialSeedDatabase();
  saveMockDb(seed);
  return seed;
}

function saveMockDb(db: AppDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetMockDb(): AppDatabase {
  const seed = createInitialSeedDatabase();
  saveMockDb(seed);
  return seed;
}

function pushMockAudit(
  db: AppDatabase,
  monthLabel: string,
  actor: string,
  category: string,
  oldValue: string,
  newValue: string,
): void {
  const entry: AuditLogEntry = {
    timestamp: formatNowTimestamp(),
    monthLabel,
    actor,
    category,
    oldValue,
    newValue,
  };
  db.auditLogs = [entry, ...db.auditLogs];
}

// ============================================================================
// LIVE FETCH HELPERS (CORS-safe text/plain;charset=utf-8)
// ============================================================================

async function postLive<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const url = getAppsScriptUrl();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Lỗi kết nối máy chủ (HTTP ${res.status})`);
  }

  const json = (await res.json()) as ApiResponse<T>;
  return json;
}

// ============================================================================
// PUBLIC API FUNCTIONS
// ============================================================================

export async function fetchAllData(): Promise<AppDatabase> {
  if (!isLiveSyncEnabled()) {
    return loadMockDb();
  }

  const url = getAppsScriptUrl();
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}_ts=${Date.now()}`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(`Không thể tải dữ liệu từ Google Sheets (HTTP ${res.status})`);
  }
  const json = (await res.json()) as ApiResponse<AppDatabase>;
  if (!json.ok || !json.data) {
    throw new Error(json.error || 'Dữ liệu trả về từ Google Sheets không hợp lệ.');
  }
  return {
    ...json.data,
    months: (json.data.months || []).map(normalizeMonthBlock),
  };
}

export async function verifyAdminKey(adminKey: string): Promise<ApiResponse<{ verified: boolean }>> {
  const trimmed = adminKey.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng nhập mã khóa quản lý (ADMIN_KEY).' };
  }

  if (!isLiveSyncEnabled()) {
    // Không hardcode ADMIN_KEY ở frontend:
    // Ở chế độ dữ liệu mẫu local, cho phép bất kỳ mã không rỗng để trải nghiệm quyền quản lý.
    return { ok: true, data: { verified: true } };
  }

  return postLive<{ verified: boolean }>({
    action: 'verifyAdminKey',
    adminKey: trimmed,
  });
}

export async function updateMemberDays(params: {
  monthLabel: string;
  member: MemberName;
  actor: MemberName;
  daysStayed: number;
  absentDatesText: string;
  absentDates: string[];
  adminKey?: string;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'updateDays',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể cập nhật ngày ở.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  if (month.status === 'Đã khóa sổ') {
    throw new Error(`${params.monthLabel} đã khóa sổ, không thể sửa ngày ở.`);
  }

  // Validate absent dates against [dateRangeStart, dateRangeEnd]
  const outOfRange = params.absentDates.filter(
    (d) => !isIsoDateInRange(d, month.dateRangeStart, month.dateRangeEnd),
  );
  if (outOfRange.length > 0) {
    throw new Error(
      `Ngày vắng (${outOfRange.map(formatIsoToFullVi).join(', ')}) nằm ngoài giới hạn cho phép (${formatIsoToFullVi(month.dateRangeStart)} – ${formatIsoToFullVi(month.dateRangeEnd)}).`,
    );
  }

  const member = month.members.find((m) => m.name === params.member);
  if (!member) throw new Error(`Không tìm thấy thành viên ${params.member}`);

  const oldDesc = `${member.daysStayed}/${month.defaultDays} ngày${
    member.absentDatesText ? ` [vắng: ${member.absentDatesText}]` : ''
  }`;
  member.daysStayed = Math.max(0, Math.round(params.daysStayed));
  member.absentDatesText = params.absentDatesText.trim();
  const newDesc = `${member.daysStayed}/${month.defaultDays} ngày${
    member.absentDatesText ? ` [vắng: ${member.absentDatesText}]` : ''
  }`;

  pushMockAudit(db, month.monthLabel, params.actor, `Ngày ở (${params.member})`, oldDesc, newDesc);
  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function addWaterEntry(params: {
  monthLabel: string;
  actor: MemberName;
  member: 'Minh' | 'Trọng';
  date: string;
  bottles: number;
}): Promise<{ month: MonthBlock; waterLogs: WaterEntry[]; auditLogs: AuditLogEntry[] }> {
  if (!isWaterManager(params.actor)) {
    throw new Error('Chỉ Minh và Trọng mới có quyền thêm lượt lấy nước.');
  }

  if (isLiveSyncEnabled()) {
    const res = await postLive<{
      month: MonthBlock;
      waterLogs: WaterEntry[];
      auditLogs: AuditLogEntry[];
    }>({
      action: 'addWater',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể thêm lượt lấy nước.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      waterLogs: res.data.waterLogs,
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  if (month.status === 'Đã khóa sổ') {
    throw new Error(`${params.monthLabel} đã khóa sổ, không thể thêm nước uống.`);
  }

  const entry: WaterEntry = {
    id: `W-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    monthLabel: params.monthLabel,
    date: params.date,
    member: params.member,
    bottles: Math.max(1, Math.round(params.bottles)),
    updatedAt: formatNowTimestamp(),
  };

  db.waterLogs.push(entry);
  pushMockAudit(
    db,
    params.monthLabel,
    params.actor,
    'Thêm nước uống',
    '-',
    `${entry.member} lấy ${entry.bottles} bình ngày ${entry.date} (ID: ${entry.id})`,
  );
  saveMockDb(db);
  return { month, waterLogs: db.waterLogs, auditLogs: db.auditLogs };
}

export async function deleteWaterEntry(params: {
  id: string;
  actor: MemberName;
}): Promise<{ month: MonthBlock | null; waterLogs: WaterEntry[]; auditLogs: AuditLogEntry[] }> {
  if (!isWaterManager(params.actor)) {
    throw new Error('Chỉ Minh và Trọng mới có quyền xóa lượt lấy nước.');
  }

  if (isLiveSyncEnabled()) {
    const res = await postLive<{
      month: MonthBlock | null;
      waterLogs: WaterEntry[];
      auditLogs: AuditLogEntry[];
    }>({
      action: 'deleteWater',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể xóa lượt lấy nước.');
    }
    return {
      month: res.data.month ? normalizeMonthBlock(res.data.month) : null,
      waterLogs: res.data.waterLogs,
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const idx = db.waterLogs.findIndex((w) => w.id === params.id);
  if (idx === -1) throw new Error('Không tìm thấy bản ghi nước uống.');
  const target = db.waterLogs[idx];

  const month = db.months.find((m) => m.monthLabel === target.monthLabel) || null;
  if (month && month.status === 'Đã khóa sổ') {
    throw new Error(`${target.monthLabel} đã khóa sổ, không thể xóa nước uống.`);
  }

  db.waterLogs.splice(idx, 1);
  pushMockAudit(
    db,
    target.monthLabel,
    params.actor,
    'Xóa nước uống',
    `${target.member} lấy ${target.bottles} bình ngày ${target.date} (ID: ${target.id})`,
    'Đã xóa',
  );
  saveMockDb(db);
  return { month, waterLogs: db.waterLogs, auditLogs: db.auditLogs };
}

export async function toggleMemberPayment(params: {
  monthLabel: string;
  member: MemberName;
  actor: MemberName;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'togglePayment',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể cập nhật trạng thái chuyển khoản.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  const member = month.members.find((m) => m.name === params.member);
  if (!member) throw new Error(`Không tìm thấy thành viên ${params.member}`);
  if (member.paymentStatus === 'Đã đóng') {
    throw new Error('Khoản tiền này đã được quản lý xác nhận Đã đóng.');
  }

  const oldStatus = member.paymentStatus;
  if (oldStatus === 'Chờ xác nhận') {
    member.paymentStatus = 'Chưa đóng';
    member.paymentReportedAt = '';
  } else {
    member.paymentStatus = 'Chờ xác nhận';
    member.paymentReportedAt = formatNowTimestamp();
  }

  pushMockAudit(
    db,
    month.monthLabel,
    params.actor,
    `Báo chuyển khoản (${params.member})`,
    oldStatus,
    `${member.paymentStatus}${member.paymentReportedAt ? ` (${member.paymentReportedAt})` : ''}`,
  );
  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function confirmMemberPayment(params: {
  monthLabel: string;
  member: MemberName;
  actor: string;
  confirmed: boolean;
  adminKey: string;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'confirmPayment',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể xác nhận thanh toán.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  const member = month.members.find((m) => m.name === params.member);
  if (!member) throw new Error(`Không tìm thấy thành viên ${params.member}`);

  const oldStatus = member.paymentStatus;
  member.paymentStatus = params.confirmed ? 'Đã đóng' : 'Chưa đóng';
  member.paymentReportedAt = params.confirmed
    ? member.paymentReportedAt || formatNowTimestamp()
    : '';

  pushMockAudit(
    db,
    month.monthLabel,
    params.actor || ADMIN_MEMBER,
    `${params.confirmed ? 'Xác nhận thanh toán' : 'Hủy xác nhận thanh toán'} (${params.member})`,
    oldStatus,
    member.paymentStatus,
  );
  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function toggleMonthLock(params: {
  monthLabel: string;
  actor: string;
  locked: boolean;
  adminKey: string;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'toggleLock',
      ...params,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể thay đổi trạng thái khóa sổ.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);

  const oldStatus = month.status;
  month.status = params.locked ? 'Đã khóa sổ' : 'Đang mở';
  pushMockAudit(
    db,
    month.monthLabel,
    params.actor || ADMIN_MEMBER,
    'Khóa/Mở sổ tháng',
    oldStatus,
    month.status,
  );
  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function updateMonthBills(params: {
  monthLabel: string;
  actor: string;
  adminKey: string;
  bills: BillsInput;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'updateBills',
      monthLabel: params.monthLabel,
      actor: params.actor,
      adminKey: params.adminKey,
      ...params.bills,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể cập nhật hóa đơn.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  if (month.status === 'Đã khóa sổ') {
    throw new Error(`${params.monthLabel} đã khóa sổ, hãy mở khóa trước khi sửa hóa đơn.`);
  }

  const oldDefaultDays = month.defaultDays;
  const oldDefaultWifiDays = month.defaultWifiDays;

  const oldSummary: string[] = [];
  const newSummary: string[] = [];

  if (month.electricityWaterFee !== params.bills.electricityWaterFee) {
    oldSummary.push(`Điện nước: ${month.electricityWaterFee}`);
    newSummary.push(`Điện nước: ${params.bills.electricityWaterFee}`);
  }
  if (month.wifiFee !== params.bills.wifiFee) {
    oldSummary.push(`Wifi: ${month.wifiFee}`);
    newSummary.push(`Wifi: ${params.bills.wifiFee}`);
  }
  if (month.cleaningFee !== params.bills.cleaningFee) {
    oldSummary.push(`Vệ sinh: ${month.cleaningFee}`);
    newSummary.push(`Vệ sinh: ${params.bills.cleaningFee}`);
  }
  if (month.waterUnitPrice !== params.bills.waterUnitPrice) {
    oldSummary.push(`Giá nước: ${month.waterUnitPrice}`);
    newSummary.push(`Giá nước: ${params.bills.waterUnitPrice}`);
  }
  if (month.defaultDays !== params.bills.defaultDays) {
    oldSummary.push(`Ngày ở MĐ: ${month.defaultDays}`);
    newSummary.push(`Ngày ở MĐ: ${params.bills.defaultDays}`);
  }
  if (month.defaultWifiDays !== params.bills.defaultWifiDays) {
    oldSummary.push(`Ngày Wifi MĐ: ${month.defaultWifiDays}`);
    newSummary.push(`Ngày Wifi MĐ: ${params.bills.defaultWifiDays}`);
  }

  month.cleaningFee = Math.max(0, params.bills.cleaningFee);
  month.electricityWaterFee = Math.max(0, params.bills.electricityWaterFee);
  month.wifiFee = Math.max(0, params.bills.wifiFee);
  month.waterUnitPrice = Math.max(0, params.bills.waterUnitPrice);
  month.defaultDays = Math.max(1, Math.round(params.bills.defaultDays));
  month.defaultWifiDays = Math.max(1, Math.round(params.bills.defaultWifiDays));

  for (const m of month.members) {
    if (month.defaultDays !== oldDefaultDays) {
      if (m.absentDatesText) {
        const count = parseAbsentRangesText(m.absentDatesText, month.monthLabel, {
          dateRangeStart: month.dateRangeStart,
          dateRangeEnd: month.dateRangeEnd,
        }).length;
        if (count > 0) {
          m.daysStayed = Math.max(0, month.defaultDays - count);
        }
      } else if (m.daysStayed === oldDefaultDays) {
        m.daysStayed = month.defaultDays;
      }
    }
    if (month.defaultWifiDays !== oldDefaultWifiDays && m.wifiDays === oldDefaultWifiDays) {
      m.wifiDays = month.defaultWifiDays;
    }
  }

  if (newSummary.length > 0) {
    pushMockAudit(
      db,
      month.monthLabel,
      params.actor || ADMIN_MEMBER,
      'Cập nhật hóa đơn',
      oldSummary.join(', '),
      newSummary.join(', '),
    );
  }
  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function updateMonthDateRange(params: {
  monthLabel: string;
  actor: string;
  adminKey: string;
  input: DateRangeInput;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  const { dateRangeStart, dateRangeEnd, pruneOutOfRange, applyAsDefaultDays } = params.input;
  if (!parseIsoDate(dateRangeStart) || !parseIsoDate(dateRangeEnd)) {
    throw new Error('Ngày bắt đầu hoặc ngày kết thúc không hợp lệ.');
  }
  if (dateRangeEnd < dateRangeStart) {
    throw new Error('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.');
  }

  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'updateDateRange',
      monthLabel: params.monthLabel,
      actor: params.actor,
      adminKey: params.adminKey,
      dateRangeStart,
      dateRangeEnd,
      pruneOutOfRange: Boolean(pruneOutOfRange),
      applyAsDefaultDays: Boolean(applyAsDefaultDays),
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể cập nhật giới hạn ngày vắng.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);
  if (month.status === 'Đã khóa sổ') {
    throw new Error(`${params.monthLabel} đã khóa sổ, hãy mở khóa trước khi sửa giới hạn ngày.`);
  }

  const oldStart = month.dateRangeStart;
  const oldEnd = month.dateRangeEnd;
  const oldDefaultDays = month.defaultDays;
  const effectiveDefaultDays = applyAsDefaultDays
    ? countDaysInclusive(dateRangeStart, dateRangeEnd)
    : oldDefaultDays;

  const affected: string[] = [];
  const memberParsed = month.members.map((m) => {
    const existing = parseAbsentRangesText(m.absentDatesText, month.monthLabel, {
      dateRangeStart: oldStart,
      dateRangeEnd: oldEnd,
    });
    const kept = existing.filter((d) => isIsoDateInRange(d, dateRangeStart, dateRangeEnd));
    const removed = existing.filter((d) => !isIsoDateInRange(d, dateRangeStart, dateRangeEnd));
    if (removed.length > 0) {
      affected.push(`${m.name} (${removed.map(formatIsoToShortVi).join(', ')})`);
    }
    return { member: m, kept, removed };
  });

  if (affected.length > 0 && !pruneOutOfRange) {
    throw new Error(
      `Có thành viên đang có ngày vắng nằm ngoài phạm vi mới: ${affected.join('; ')}.`,
    );
  }

  month.dateRangeStart = dateRangeStart;
  month.dateRangeEnd = dateRangeEnd;
  if (applyAsDefaultDays && effectiveDefaultDays > 0) {
    month.defaultDays = effectiveDefaultDays;
  }

  for (const item of memberParsed) {
    const { member, kept, removed } = item;
    if (removed.length > 0 && pruneOutOfRange) {
      const oldDays = member.daysStayed;
      const oldText = member.absentDatesText;
      const newText = formatAbsentRanges(kept);
      const newDays = Math.max(0, month.defaultDays - kept.length);
      member.absentDatesText = newText;
      member.daysStayed = newDays;
      pushMockAudit(
        db,
        month.monthLabel,
        params.actor || ADMIN_MEMBER,
        `Loại ngày vắng ngoài giới hạn (${member.name})`,
        `${oldDays} ngày [${oldText}]`,
        `${newDays} ngày${newText ? ` [${newText}]` : ' [không vắng]'}`,
      );
    } else if (applyAsDefaultDays && month.defaultDays !== oldDefaultDays) {
      if (member.absentDatesText && kept.length > 0) {
        member.daysStayed = Math.max(0, month.defaultDays - kept.length);
      } else if (!member.absentDatesText && member.daysStayed === oldDefaultDays) {
        member.daysStayed = month.defaultDays;
      }
    }
  }

  let newAuditVal = `${dateRangeStart} → ${dateRangeEnd}`;
  if (applyAsDefaultDays && month.defaultDays !== oldDefaultDays) {
    newAuditVal += ` (Ngày ở MĐ: ${oldDefaultDays} → ${month.defaultDays})`;
  }
  pushMockAudit(
    db,
    month.monthLabel,
    params.actor || ADMIN_MEMBER,
    'Giới hạn Date Picker ngày vắng',
    `${oldStart} → ${oldEnd}`,
    newAuditVal,
  );

  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function updateMonthNotes(params: {
  monthLabel: string;
  actor: string;
  adminKey: string;
  notes: NotesInput;
}): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'updateNotes',
      monthLabel: params.monthLabel,
      actor: params.actor,
      adminKey: params.adminKey,
      monthNote: params.notes.monthNote,
      memberNotes: params.notes.memberNotes,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể lưu ghi chú tháng.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const month = db.months.find((m) => m.monthLabel === params.monthLabel);
  if (!month) throw new Error(`Không tìm thấy ${params.monthLabel}`);

  // Admin vẫn được sửa ghi chú ngay cả khi tháng Đã khóa sổ!
  const newMonthNote = params.notes.monthNote.trim();
  const oldChanges: string[] = [];
  const newChanges: string[] = [];

  if (month.monthNote !== newMonthNote) {
    oldChanges.push(`Chung: ${month.monthNote || '(trống)'}`);
    newChanges.push(`Chung: ${newMonthNote || '(trống)'}`);
    month.monthNote = newMonthNote;
  }

  for (const m of MEMBERS) {
    const oldVal = month.memberNotes[m] || '';
    const newVal = (params.notes.memberNotes[m] || '').trim();
    if (oldVal !== newVal) {
      oldChanges.push(`${m}: ${oldVal || '(trống)'}`);
      newChanges.push(`${m}: ${newVal || '(trống)'}`);
      month.memberNotes[m] = newVal;
    }
  }

  if (newChanges.length > 0) {
    pushMockAudit(
      db,
      month.monthLabel,
      params.actor || ADMIN_MEMBER,
      'Cập nhật ghi chú tháng',
      oldChanges.join(' | '),
      newChanges.join(' | '),
    );
  }

  saveMockDb(db);
  return { month, auditLogs: db.auditLogs };
}

export async function createNewMonth(
  payload: CreateMonthPayload,
): Promise<{ month: MonthBlock; auditLogs: AuditLogEntry[] }> {
  if (isLiveSyncEnabled()) {
    const res = await postLive<{ month: MonthBlock; auditLogs: AuditLogEntry[] }>({
      action: 'createMonth',
      ...payload,
    });
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'Không thể tạo tháng mới.');
    }
    return {
      month: normalizeMonthBlock(res.data.month),
      auditLogs: res.data.auditLogs,
    };
  }

  const db = loadMockDb();
  const exists = db.months.some(
    (m) => m.monthLabel.toLowerCase() === payload.monthLabel.trim().toLowerCase(),
  );
  if (exists) {
    throw new Error(`${payload.monthLabel} đã tồn tại!`);
  }
  if (!parseIsoDate(payload.dateRangeStart) || !parseIsoDate(payload.dateRangeEnd)) {
    throw new Error('Ngày bắt đầu hoặc ngày kết thúc chu kỳ không hợp lệ.');
  }
  if (payload.dateRangeEnd < payload.dateRangeStart) {
    throw new Error('Ngày kết thúc chu kỳ phải lớn hơn hoặc bằng ngày bắt đầu.');
  }

  const newMonth: MonthBlock = {
    monthLabel: payload.monthLabel.trim(),
    status: 'Đang mở',
    defaultDays: Math.max(1, Math.round(payload.defaultDays)),
    defaultWifiDays: Math.max(1, Math.round(payload.defaultWifiDays)),
    cleaningFee: Math.max(0, payload.cleaningFee),
    electricityWaterFee: Math.max(0, payload.electricityWaterFee),
    wifiFee: Math.max(0, payload.wifiFee),
    waterUnitPrice: Math.max(0, payload.waterUnitPrice),
    dateRangeStart: payload.dateRangeStart,
    dateRangeEnd: payload.dateRangeEnd,
    monthNote: '',
    memberNotes: createEmptyMemberNotes(),
    members: MEMBERS.map((name) => ({
      name,
      daysStayed: Math.max(1, Math.round(payload.defaultDays)),
      absentDatesText: '',
      wifiDays: Math.max(1, Math.round(payload.defaultWifiDays)),
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    })),
  };

  db.months.push(newMonth);
  pushMockAudit(
    db,
    newMonth.monthLabel,
    payload.actor || ADMIN_MEMBER,
    'Tạo tháng mới',
    '-',
    `Điện nước: ${newMonth.electricityWaterFee}, Wifi: ${newMonth.wifiFee}, Vệ sinh: ${newMonth.cleaningFee}, Giá nước: ${newMonth.waterUnitPrice}, Ngày MĐ: ${newMonth.defaultDays}, Chu kỳ: ${newMonth.dateRangeStart} → ${newMonth.dateRangeEnd}`,
  );
  saveMockDb(db);
  return { month: newMonth, auditLogs: db.auditLogs };
}
