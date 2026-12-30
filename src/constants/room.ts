import type { AppDatabase, MemberName, MonthBlock, WaterEntry } from '../types';

export const MEMBERS: MemberName[] = [
  'Luân',
  'Minh',
  'Vĩnh',
  'Khang',
  'Trọng',
  'Thịnh',
  'Tiến',
];

export const ADMIN_MEMBER: MemberName = 'Khang';

export const WATER_MANAGERS: readonly ('Minh' | 'Trọng')[] = ['Minh', 'Trọng'];

export function isWaterManager(name: MemberName | null | undefined): name is 'Minh' | 'Trọng' {
  return name === 'Minh' || name === 'Trọng';
}

export const DEFAULT_NEW_MONTH_VALUES = {
  cleaningFee: 100,
  electricityWaterFee: 0,
  wifiFee: 250,
  waterUnitPrice: 15,
  defaultWifiDays: 30,
};

export const INITIAL_MONTH_LABEL = 'Tháng 12/2026';

export const INITIAL_WATER_LOGS: WaterEntry[] = [
  {
    id: 'W-202612-01',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-10',
    member: 'Trọng',
    bottles: 1,
    updatedAt: '2026-12-10 19:00',
  },
  {
    id: 'W-202612-02',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-12',
    member: 'Minh',
    bottles: 1,
    updatedAt: '2026-12-12 18:30',
  },
  {
    id: 'W-202612-03',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-15',
    member: 'Trọng',
    bottles: 1,
    updatedAt: '2026-12-15 20:10',
  },
  {
    id: 'W-202612-04',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-17',
    member: 'Minh',
    bottles: 1,
    updatedAt: '2026-12-17 17:45',
  },
  {
    id: 'W-202612-05',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-19',
    member: 'Minh',
    bottles: 1,
    updatedAt: '2026-12-19 19:20',
  },
  {
    id: 'W-202612-06',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-22',
    member: 'Minh',
    bottles: 1,
    updatedAt: '2026-12-22 18:15',
  },
  {
    id: 'W-202612-07',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-25',
    member: 'Trọng',
    bottles: 1,
    updatedAt: '2026-12-25 19:05',
  },
  {
    id: 'W-202612-08',
    monthLabel: INITIAL_MONTH_LABEL,
    date: '2026-12-28',
    member: 'Minh',
    bottles: 1,
    updatedAt: '2026-12-28 18:40',
  },
];

export function createEmptyMemberNotes(): Record<MemberName, string> {
  return {
    Luân: '',
    Minh: '',
    Vĩnh: '',
    Khang: '',
    Trọng: '',
    Thịnh: '',
    Tiến: '',
  };
}

export const INITIAL_MONTH_DEC_2026: MonthBlock = {
  monthLabel: INITIAL_MONTH_LABEL,
  status: 'Đang mở',
  defaultDays: 28,
  defaultWifiDays: 30,
  cleaningFee: 100,
  electricityWaterFee: 622.828,
  wifiFee: 250,
  waterUnitPrice: 15,
  dateRangeStart: '2026-12-01',
  dateRangeEnd: '2026-12-28',
  monthNote: '',
  memberNotes: {
    Luân: 'Nhớ kiểm tra lại 3 ngày vắng tháng 12 trên lịch trước khi chuyển khoản nhé!',
    Minh: '',
    Vĩnh: '',
    Khang: '',
    Trọng: '',
    Thịnh: '',
    Tiến: '',
  },
  members: [
    {
      name: 'Luân',
      daysStayed: 25,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Minh',
      daysStayed: 23,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Vĩnh',
      daysStayed: 28,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Khang',
      daysStayed: 28,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Trọng',
      daysStayed: 28,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Thịnh',
      daysStayed: 28,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
    {
      name: 'Tiến',
      daysStayed: 28,
      absentDatesText: '',
      wifiDays: 30,
      paymentStatus: 'Chưa đóng',
      paymentReportedAt: '',
    },
  ],
};

export function createInitialSeedDatabase(): AppDatabase {
  return {
    months: [structuredClone(INITIAL_MONTH_DEC_2026)],
    waterLogs: structuredClone(INITIAL_WATER_LOGS),
    auditLogs: [
      {
        timestamp: '2026-12-28 20:00',
        monthLabel: INITIAL_MONTH_LABEL,
        actor: 'Hệ thống',
        category: 'Khởi tạo dữ liệu',
        oldValue: '-',
        newValue: 'Tạo bảng chia tiền Tháng 12/2026 (dữ liệu khởi đầu)',
      },
    ],
  };
}
