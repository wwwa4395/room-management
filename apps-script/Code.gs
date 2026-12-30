/**
 * PHÒNG 1204 — Quản lý & Chia tiền sinh hoạt hằng tháng
 * Google Apps Script Backend (Code.gs)
 *
 * Quản lý 3 tab chuẩn (không đụng chạm các tab lịch sử cũ):
 * 1. Du_lieu_thang
 * 2. Lich_su_nuoc
 * 3. Audit_Log
 *
 * CẤU HÌNH BẢO MẬT:
 * - Thêm Script Property tên `ADMIN_KEY` tại:
 *   Project Settings (Cài đặt dự án) -> Script Properties (Thuộc tính tập lệnh)
 * - Không hardcode ADMIN_KEY ở frontend.
 */

var SHEET_MONTHS = 'Du_lieu_thang';
var SHEET_WATER = 'Lich_su_nuoc';
var SHEET_AUDIT = 'Audit_Log';

var MEMBERS = ['Luân', 'Minh', 'Vĩnh', 'Khang', 'Trọng', 'Thịnh', 'Tiến'];
var ADMIN_MEMBER = 'Khang';
var WATER_MANAGERS = ['Minh', 'Trọng'];
var MONTH_LABEL_REGEX = /^Tháng\s+\d{1,2}\/\d{4}$/i;

var ROW_LABEL_DATE_RANGE = 'Giới hạn chọn ngày vắng';
var ROW_LABEL_MONTH_NOTE = 'Ghi chú chung tháng';
var ROW_LABEL_MEMBER_NOTES_HEADER = 'Ghi chú riêng theo tên';
var ROW_LABEL_MEMBER_NOTES = 'Ghi chú riêng';

// ============================================================================
// KHỞI TẠO 3 TAB CHUẨN & DỮ LIỆU THÁNG 12/2026
// ============================================================================

function ensureCoreSheetsExist_(ss) {
  var monthSheet = ss.getSheetByName(SHEET_MONTHS);
  if (!monthSheet) {
    monthSheet = ss.insertSheet(SHEET_MONTHS);
  }

  var waterSheet = ss.getSheetByName(SHEET_WATER);
  if (!waterSheet) {
    waterSheet = ss.insertSheet(SHEET_WATER);
  }
  if (waterSheet.getLastRow() === 0) {
    waterSheet
      .getRange(1, 1, 1, 6)
      .setValues([['ID', 'Tháng', 'Ngày lấy', 'Người lấy', 'Số bình', 'Thời gian cập nhật']]);
    styleHeaderRow_(waterSheet.getRange(1, 1, 1, 6), '#0f766e');
    waterSheet.setFrozenRows(1);
    waterSheet.setColumnWidths(1, 6, 130);
    waterSheet.setColumnWidth(6, 165);
  }

  var auditSheet = ss.getSheetByName(SHEET_AUDIT);
  if (!auditSheet) {
    auditSheet = ss.insertSheet(SHEET_AUDIT);
  }
  if (auditSheet.getLastRow() === 0) {
    auditSheet
      .getRange(1, 1, 1, 6)
      .setValues([['Thời gian', 'Tháng', 'Người thao tác', 'Hạng mục', 'Giá trị cũ', 'Giá trị mới']]);
    styleHeaderRow_(auditSheet.getRange(1, 1, 1, 6), '#334155');
    auditSheet.setFrozenRows(1);
    auditSheet.setColumnWidth(1, 155);
    auditSheet.setColumnWidth(2, 125);
    auditSheet.setColumnWidth(3, 120);
    auditSheet.setColumnWidth(4, 175);
    auditSheet.setColumnWidth(5, 220);
    auditSheet.setColumnWidth(6, 260);
  }

  return {
    monthSheet: monthSheet,
    waterSheet: waterSheet,
    auditSheet: auditSheet,
  };
}

/**
 * Chạy hàm này 1 lần trong Apps Script Editor để tạo 3 tab chuẩn
 * và nạp dữ liệu khởi đầu kèm công thức thật cho Tháng 12/2026.
 * Không xóa hoặc đụng chạm bất kỳ tab lịch sử nào khác trong file.
 * Nếu Tháng 12/2026 đã tồn tại từ bản cũ bị Google Sheets locale vi_VN
 * tự đổi "Tháng 12/2026" thành Date hoặc lỗi #ERROR! ở công thức, hàm sẽ tự động sửa lại.
 */
function initSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureCoreSheetsExist_(ss);
  var monthSheet = sheets.monthSheet;
  var waterSheet = sheets.waterSheet;
  var auditSheet = sheets.auditSheet;

  // Chuẩn hóa cột Tháng ở Lich_su_nuoc về dạng chuỗi thuần ('@') để SUMIFS khớp tuyệt đối
  normalizeMonthTextColumn_(waterSheet, 2, 2);
  normalizeMonthTextColumn_(auditSheet, 2, 2);

  var initialLabel = 'Tháng 12/2026';
  var existingBlock = findMonthBlockRow_(monthSheet, initialLabel);

  if (existingBlock === -1) {
    var lastRow = monthSheet.getLastRow();
    var startRow = lastRow === 0 ? 1 : lastRow + 3;

    writeMonthBlock_(monthSheet, startRow, {
      monthLabel: initialLabel,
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
      memberNotes: createEmptyMemberNotes_(),
      memberDays: {
        Luân: 25,
        Minh: 23,
        Vĩnh: 28,
        Khang: 28,
        Trọng: 28,
        Thịnh: 28,
        Tiến: 28,
      },
    });

    // Nạp dữ liệu nước uống Tháng 12/2026 nếu chưa có bản ghi nào của tháng này
    var existingWater = readWaterLogs_(waterSheet).filter(function (w) {
      return w.monthLabel === initialLabel;
    });
    if (existingWater.length === 0) {
      var seedWater = [
        ['W-202612-01', initialLabel, '2026-12-10', 'Trọng', 1, '2026-12-10 19:00'],
        ['W-202612-02', initialLabel, '2026-12-12', 'Minh', 1, '2026-12-12 18:30'],
        ['W-202612-03', initialLabel, '2026-12-15', 'Trọng', 1, '2026-12-15 20:10'],
        ['W-202612-04', initialLabel, '2026-12-17', 'Minh', 1, '2026-12-17 17:45'],
        ['W-202612-05', initialLabel, '2026-12-19', 'Minh', 1, '2026-12-19 19:20'],
        ['W-202612-06', initialLabel, '2026-12-22', 'Minh', 1, '2026-12-22 18:15'],
        ['W-202612-07', initialLabel, '2026-12-25', 'Trọng', 1, '2026-12-25 19:05'],
        ['W-202612-08', initialLabel, '2026-12-28', 'Minh', 1, '2026-12-28 18:40'],
      ];
      var waterStart = waterSheet.getLastRow() + 1;
      waterSheet.getRange(waterStart, 2, seedWater.length, 2).setNumberFormat('@');
      waterSheet.getRange(waterStart, 6, seedWater.length, 1).setNumberFormat('@');
      waterSheet.getRange(waterStart, 1, seedWater.length, 6).setValues(seedWater);
    }

    appendAuditLog_(
      auditSheet,
      initialLabel,
      'Hệ thống',
      'Khởi tạo dữ liệu',
      '-',
      'Tạo 3 tab chuẩn và nạp dữ liệu Tháng 12/2026 (chu kỳ 2026-12-01 → 2026-12-28)'
    );
  } else {
    // Tự sửa lỗi cho block cũ nếu A1 bị ép sang kiểu Date hoặc công thức bị #ERROR! do locale vi_VN
    var aCell = monthSheet.getRange(existingBlock, 1);
    aCell.setNumberFormat('@');
    aCell.setValue(initialLabel);

    var checkDisplay = monthSheet.getRange(existingBlock + 1, 5, 10, 8).getDisplayValues();
    var hasFormulaError = false;
    for (var r = 0; r < checkDisplay.length; r++) {
      for (var c = 0; c < checkDisplay[r].length; c++) {
        if (String(checkDisplay[r][c]).indexOf('#ERROR!') !== -1) {
          hasFormulaError = true;
          break;
        }
      }
      if (hasFormulaError) break;
    }
    if (hasFormulaError) {
      applyBlockFormulas_(monthSheet, existingBlock);
    }
  }

  SpreadsheetApp.flush();
}

// ============================================================================
// HTTP HANDLERS (doGet & doPost)
// ============================================================================

function doGet() {
  try {
    var data = readAllData_();
    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Thiếu dữ liệu gửi lên (empty body).' });
    }

    var payload = JSON.parse(e.postData.contents);
    var action = String(payload.action || '').trim();

    if (action === 'verifyAdminKey') {
      var check = verifyAdminKey_(payload.adminKey);
      if (!check.ok) {
        return jsonResponse_(check);
      }
      return jsonResponse_({ ok: true, data: { verified: true } });
    }

    // Các thao tác ghi dữ liệu sử dụng ScriptLock để tránh xung đột ghi đồng thời
    if (!lock.tryLock(15000)) {
      return jsonResponse_({
        ok: false,
        error: 'Hệ thống đang xử lý thao tác khác, vui lòng thử lại sau vài giây.',
      });
    }

    var result;
    switch (action) {
      case 'updateDays':
        result = handleUpdateDays_(payload);
        break;
      case 'addWater':
        result = handleAddWater_(payload);
        break;
      case 'deleteWater':
        result = handleDeleteWater_(payload);
        break;
      case 'togglePayment':
        result = handleTogglePayment_(payload);
        break;
      case 'confirmPayment':
        result = handleConfirmPayment_(payload);
        break;
      case 'toggleLock':
        result = handleToggleLock_(payload);
        break;
      case 'updateBills':
        result = handleUpdateBills_(payload);
        break;
      case 'updateDateRange':
        result = handleUpdateDateRange_(payload);
        break;
      case 'updateNotes':
        result = handleUpdateNotes_(payload);
        break;
      case 'createMonth':
        result = handleCreateMonth_(payload);
        break;
      default:
        result = { ok: false, error: 'Action không hợp lệ: ' + action };
    }

    return jsonResponse_(result);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {
      // ignore if not held
    }
  }
}

// ============================================================================
// ACTION HANDLERS
// ============================================================================

function handleUpdateDays_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var memberName = String(payload.member || '').trim();
  var actor = String(payload.actor || memberName).trim();

  if (MEMBERS.indexOf(memberName) === -1) {
    return { ok: false, error: 'Thành viên không hợp lệ: ' + memberName };
  }

  // Thành viên chỉ được sửa ngày của chính mình (hoặc Admin hợp lệ)
  if (actor !== memberName) {
    var adminCheck = verifyAdminKey_(payload.adminKey);
    if (!adminCheck.ok) {
      return { ok: false, error: 'Bạn chỉ được chỉnh sửa ngày ở/ngày vắng của chính mình.' };
    }
  }

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + ' trên Google Sheets.' };
  }

  var parsedBlock = parseMonthBlock_(monthSheet, startRow);
  if (parsedBlock.status === 'Đã khóa sổ') {
    return { ok: false, error: monthLabel + ' đã khóa sổ, không thể chỉnh sửa ngày ở.' };
  }

  var rangeStart = parsedBlock.dateRangeStart;
  var rangeEnd = parsedBlock.dateRangeEnd;
  var newAbsentText = String(payload.absentDatesText || '').trim();

  // Validate nghiêm ngặt danh sách ngày vắng phía server nằm trong [dateRangeStart, dateRangeEnd]
  var candidateDates = [];
  if (Array.isArray(payload.absentDates)) {
    for (var idx = 0; idx < payload.absentDates.length; idx++) {
      var iso = String(payload.absentDates[idx] || '').trim();
      if (!isValidIsoDate_(iso)) {
        return { ok: false, error: 'Ngày vắng không hợp lệ: ' + iso };
      }
      candidateDates.push(iso);
    }
  } else if (newAbsentText) {
    candidateDates = parseAbsentDatesToIsoList_(newAbsentText, monthLabel, rangeStart, rangeEnd);
  }

  var outOfBounds = [];
  for (var j = 0; j < candidateDates.length; j++) {
    var d = candidateDates[j];
    if (d < rangeStart || d > rangeEnd) {
      outOfBounds.push(formatIsoToFullVi_(d));
    }
  }
  if (outOfBounds.length > 0) {
    return {
      ok: false,
      error:
        'Ngày vắng (' +
        outOfBounds.join(', ') +
        ') nằm ngoài giới hạn cho phép của ' +
        monthLabel +
        ' (' +
        formatIsoToFullVi_(rangeStart) +
        ' – ' +
        formatIsoToFullVi_(rangeEnd) +
        ').',
    };
  }

  var memberOffset = MEMBERS.indexOf(memberName);
  var memberRow = startRow + 3 + memberOffset;

  var defaultDays = parsedBlock.defaultDays;
  var newDays = Number(payload.daysStayed);
  if (!isFinite(newDays) || newDays < 0) {
    return { ok: false, error: 'Số ngày ở không hợp lệ.' };
  }
  newDays = Math.max(0, Math.round(newDays));

  var oldDays = Number(monthSheet.getRange(memberRow, 2).getValue()) || 0;
  var oldAbsentText = formatCellText_(monthSheet.getRange(memberRow, 3).getValue());

  // CHỈ ghi vào 2 ô Input: B (Số ngày ở) và C (Ngày vắng). Tuyệt đối không ghi đè ô công thức!
  monthSheet.getRange(memberRow, 2).setValue(newDays);
  var absentCell = monthSheet.getRange(memberRow, 3);
  absentCell.setNumberFormat('@');
  absentCell.setValue(newAbsentText);

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    'Ngày ở (' + memberName + ')',
    oldDays + '/' + defaultDays + ' ngày' + (oldAbsentText ? ' [vắng: ' + oldAbsentText + ']' : ''),
    newDays + '/' + defaultDays + ' ngày' + (newAbsentText ? ' [vắng: ' + newAbsentText + ']' : '')
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleAddWater_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var waterSheet = getRequiredSheet_(ss, SHEET_WATER);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || '').trim();
  var member = String(payload.member || actor).trim();
  var dateStr = String(payload.date || '').trim();
  var bottles = Number(payload.bottles);

  if (WATER_MANAGERS.indexOf(actor) === -1) {
    return { ok: false, error: 'Chỉ Minh và Trọng mới có quyền thêm lượt lấy nước.' };
  }
  if (WATER_MANAGERS.indexOf(member) === -1) {
    return { ok: false, error: 'Người lấy nước phải là Minh hoặc Trọng.' };
  }
  if (!isValidIsoDate_(dateStr)) {
    return { ok: false, error: 'Định dạng ngày lấy không hợp lệ (cần YYYY-MM-DD).' };
  }
  if (!isFinite(bottles) || bottles <= 0) {
    return { ok: false, error: 'Số bình phải lớn hơn 0.' };
  }
  bottles = Math.round(bottles);

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + ' trên Google Sheets.' };
  }
  var status = String(monthSheet.getRange(startRow, 3).getValue() || '').trim();
  if (status === 'Đã khóa sổ') {
    return { ok: false, error: monthLabel + ' đã khóa sổ, không thể thêm nước uống.' };
  }

  var nowStr = formatNow_();
  var newId = 'W-' + new Date().getTime() + '-' + Math.floor(Math.random() * 1000);
  var nextRow = waterSheet.getLastRow() + 1;
  // Đặt định dạng text '@' cho cột B (Tháng), C (Ngày lấy), F (Thời gian) để không bị ép sang Date
  waterSheet.getRange(nextRow, 2, 1, 2).setNumberFormat('@');
  waterSheet.getRange(nextRow, 6).setNumberFormat('@');
  waterSheet.getRange(nextRow, 1, 1, 6).setValues([[newId, monthLabel, dateStr, member, bottles, nowStr]]);

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    'Thêm nước uống',
    '-',
    member + ' lấy ' + bottles + ' bình ngày ' + dateStr + ' (ID: ' + newId + ')'
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      waterLogs: readWaterLogs_(waterSheet),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleDeleteWater_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var waterSheet = getRequiredSheet_(ss, SHEET_WATER);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var actor = String(payload.actor || '').trim();
  var id = String(payload.id || '').trim();

  if (WATER_MANAGERS.indexOf(actor) === -1) {
    return { ok: false, error: 'Chỉ Minh và Trọng mới có quyền xóa lượt lấy nước.' };
  }
  if (!id) {
    return { ok: false, error: 'Thiếu ID bản ghi nước cần xóa.' };
  }

  var lastRow = waterSheet.getLastRow();
  if (lastRow < 2) {
    return { ok: false, error: 'Không tìm thấy bản ghi nước để xóa.' };
  }

  var range = waterSheet.getRange(2, 1, lastRow - 1, 6);
  var values = range.getValues();
  var displays = range.getDisplayValues();
  var targetRowIndex = -1;
  var deletedEntry = null;

  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) {
      targetRowIndex = i + 2;
      deletedEntry = {
        id: String(values[i][0]).trim(),
        monthLabel: formatMonthLabelCell_(values[i][1], displays[i][1]),
        date: formatCellDateIso_(values[i][2]),
        member: String(values[i][3]).trim(),
        bottles: Number(values[i][4]) || 0,
      };
      break;
    }
  }

  if (targetRowIndex === -1 || !deletedEntry) {
    return { ok: false, error: 'Không tìm thấy bản ghi nước có ID: ' + id };
  }

  var startRow = findMonthBlockRow_(monthSheet, deletedEntry.monthLabel);
  if (startRow !== -1) {
    var status = String(monthSheet.getRange(startRow, 3).getValue() || '').trim();
    if (status === 'Đã khóa sổ') {
      return { ok: false, error: deletedEntry.monthLabel + ' đã khóa sổ, không thể xóa nước uống.' };
    }
  }

  waterSheet.deleteRow(targetRowIndex);

  appendAuditLog_(
    auditSheet,
    deletedEntry.monthLabel,
    actor,
    'Xóa nước uống',
    deletedEntry.member + ' lấy ' + deletedEntry.bottles + ' bình ngày ' + deletedEntry.date + ' (ID: ' + id + ')',
    'Đã xóa'
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: startRow !== -1 ? parseMonthBlock_(monthSheet, startRow) : null,
      waterLogs: readWaterLogs_(waterSheet),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleTogglePayment_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var memberName = String(payload.member || '').trim();
  var actor = String(payload.actor || memberName).trim();

  if (MEMBERS.indexOf(memberName) === -1) {
    return { ok: false, error: 'Thành viên không hợp lệ.' };
  }
  if (actor !== memberName) {
    return { ok: false, error: 'Bạn chỉ được báo chuyển khoản cho khoản tiền của chính mình.' };
  }

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  var memberRow = startRow + 3 + MEMBERS.indexOf(memberName);
  var currentStatus = String(monthSheet.getRange(memberRow, 11).getValue() || 'Chưa đóng').trim();

  if (currentStatus === 'Đã đóng') {
    return {
      ok: false,
      error: 'Khoản tiền này đã được quản lý xác nhận Đã đóng.',
    };
  }

  var nextStatus = currentStatus === 'Chờ xác nhận' ? 'Chưa đóng' : 'Chờ xác nhận';
  var reportedAt = nextStatus === 'Chờ xác nhận' ? formatNow_() : '';

  monthSheet.getRange(memberRow, 11).setValue(nextStatus);
  var tsCell = monthSheet.getRange(memberRow, 12);
  tsCell.setNumberFormat('@');
  tsCell.setValue(reportedAt);

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    'Báo chuyển khoản (' + memberName + ')',
    currentStatus,
    nextStatus + (reportedAt ? ' (' + reportedAt + ')' : '')
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleConfirmPayment_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var memberName = String(payload.member || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();
  var confirmed = Boolean(payload.confirmed);

  if (MEMBERS.indexOf(memberName) === -1) {
    return { ok: false, error: 'Thành viên không hợp lệ.' };
  }

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  var memberRow = startRow + 3 + MEMBERS.indexOf(memberName);
  var oldStatus = String(monthSheet.getRange(memberRow, 11).getValue() || 'Chưa đóng').trim();
  var oldReportedAt = formatCellText_(monthSheet.getRange(memberRow, 12).getValue());

  var newStatus = confirmed ? 'Đã đóng' : 'Chưa đóng';
  var newReportedAt = confirmed ? oldReportedAt || formatNow_() : '';

  monthSheet.getRange(memberRow, 11).setValue(newStatus);
  var tsCell = monthSheet.getRange(memberRow, 12);
  tsCell.setNumberFormat('@');
  tsCell.setValue(newReportedAt);

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    (confirmed ? 'Xác nhận thanh toán' : 'Hủy xác nhận thanh toán') + ' (' + memberName + ')',
    oldStatus,
    newStatus
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleToggleLock_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  var oldStatus = String(monthSheet.getRange(startRow, 3).getValue() || 'Đang mở').trim();
  var newStatus =
    typeof payload.locked === 'boolean'
      ? payload.locked
        ? 'Đã khóa sổ'
        : 'Đang mở'
      : oldStatus === 'Đã khóa sổ'
      ? 'Đang mở'
      : 'Đã khóa sổ';

  monthSheet.getRange(startRow, 3).setValue(newStatus);

  appendAuditLog_(auditSheet, monthLabel, actor, 'Khóa/Mở sổ tháng', oldStatus, newStatus);

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleUpdateBills_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  var parsedBlock = parseMonthBlock_(monthSheet, startRow);
  if (parsedBlock.status === 'Đã khóa sổ') {
    return { ok: false, error: monthLabel + ' đã khóa sổ, hãy mở khóa trước khi sửa hóa đơn.' };
  }

  var oldDefaultDays = parsedBlock.defaultDays;
  var oldDefaultWifiDays = parsedBlock.defaultWifiDays;
  var oldCleaning = parsedBlock.cleaningFee;
  var oldElecWater = parsedBlock.electricityWaterFee;
  var oldWifi = parsedBlock.wifiFee;
  var oldWaterPrice = parsedBlock.waterUnitPrice;

  var newDefaultDays = Math.max(1, Math.round(Number(payload.defaultDays)));
  var newDefaultWifiDays = Math.max(1, Math.round(Number(payload.defaultWifiDays)));
  var newCleaning = Math.max(0, Number(payload.cleaningFee) || 0);
  var newElecWater = Math.max(0, Number(payload.electricityWaterFee) || 0);
  var newWifi = Math.max(0, Number(payload.wifiFee) || 0);
  var newWaterPrice = Math.max(0, Number(payload.waterUnitPrice) || 0);

  if (!isFinite(newDefaultDays) || !isFinite(newDefaultWifiDays)) {
    return { ok: false, error: 'Số ngày mặc định không hợp lệ.' };
  }

  // CHỈ ghi vào các ô Input của hóa đơn và ngày mặc định. Không ghi đè bất kỳ ô công thức nào!
  monthSheet.getRange(startRow, 5).setValue(newDefaultDays);
  monthSheet.getRange(startRow, 7).setValue(newDefaultWifiDays);
  monthSheet.getRange(startRow + 1, 2).setValue(newCleaning);
  monthSheet.getRange(startRow + 1, 4).setValue(newElecWater);
  monthSheet.getRange(startRow + 1, 6).setValue(newWifi);
  monthSheet.getRange(startRow + 1, 8).setValue(newWaterPrice);

  // Đồng bộ nhẹ cho các thành viên đang dùng giá trị mặc định cũ
  if (newDefaultDays !== oldDefaultDays || newDefaultWifiDays !== oldDefaultWifiDays) {
    var memberInputs = monthSheet.getRange(startRow + 3, 2, MEMBERS.length, 3).getValues();
    for (var i = 0; i < MEMBERS.length; i++) {
      var mRow = startRow + 3 + i;
      var curDays = Number(memberInputs[i][0]) || 0;
      var curAbsent = formatCellText_(memberInputs[i][1]);
      var curWifiDays = Number(memberInputs[i][2]) || 0;

      if (newDefaultDays !== oldDefaultDays) {
        if (curAbsent) {
          var absentList = parseAbsentDatesToIsoList_(
            curAbsent,
            monthLabel,
            parsedBlock.dateRangeStart,
            parsedBlock.dateRangeEnd
          );
          if (absentList.length > 0) {
            monthSheet.getRange(mRow, 2).setValue(Math.max(0, newDefaultDays - absentList.length));
          }
        } else if (curDays === oldDefaultDays) {
          monthSheet.getRange(mRow, 2).setValue(newDefaultDays);
        }
      }

      if (newDefaultWifiDays !== oldDefaultWifiDays && curWifiDays === oldDefaultWifiDays) {
        monthSheet.getRange(mRow, 4).setValue(newDefaultWifiDays);
      }
    }
  }

  var changesOld = [];
  var changesNew = [];
  if (oldElecWater !== newElecWater) {
    changesOld.push('Điện nước: ' + oldElecWater);
    changesNew.push('Điện nước: ' + newElecWater);
  }
  if (oldWifi !== newWifi) {
    changesOld.push('Wifi: ' + oldWifi);
    changesNew.push('Wifi: ' + newWifi);
  }
  if (oldCleaning !== newCleaning) {
    changesOld.push('Vệ sinh: ' + oldCleaning);
    changesNew.push('Vệ sinh: ' + newCleaning);
  }
  if (oldWaterPrice !== newWaterPrice) {
    changesOld.push('Giá nước: ' + oldWaterPrice);
    changesNew.push('Giá nước: ' + newWaterPrice);
  }
  if (oldDefaultDays !== newDefaultDays) {
    changesOld.push('Ngày ở MĐ: ' + oldDefaultDays);
    changesNew.push('Ngày ở MĐ: ' + newDefaultDays);
  }
  if (oldDefaultWifiDays !== newDefaultWifiDays) {
    changesOld.push('Ngày Wifi MĐ: ' + oldDefaultWifiDays);
    changesNew.push('Ngày Wifi MĐ: ' + newDefaultWifiDays);
  }

  if (changesNew.length > 0) {
    appendAuditLog_(
      auditSheet,
      monthLabel,
      actor,
      'Cập nhật hóa đơn',
      changesOld.join(', '),
      changesNew.join(', ')
    );
  }

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleUpdateDateRange_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();
  var newStart = String(payload.dateRangeStart || '').trim();
  var newEnd = String(payload.dateRangeEnd || '').trim();
  var pruneOutOfRange = Boolean(payload.pruneOutOfRange);
  var applyAsDefaultDays = Boolean(payload.applyAsDefaultDays);

  if (!isValidIsoDate_(newStart) || !isValidIsoDate_(newEnd)) {
    return { ok: false, error: 'Định dạng ngày bắt đầu / kết thúc không hợp lệ (cần YYYY-MM-DD).' };
  }
  if (newEnd < newStart) {
    return { ok: false, error: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.' };
  }

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  var parsedBlock = parseMonthBlock_(monthSheet, startRow);
  if (parsedBlock.status === 'Đã khóa sổ') {
    return { ok: false, error: monthLabel + ' đã khóa sổ, hãy mở khóa trước khi sửa giới hạn ngày.' };
  }

  var extraRows = ensureBlockExtraRows_(monthSheet, startRow, parsedBlock);
  var oldStart = parsedBlock.dateRangeStart;
  var oldEnd = parsedBlock.dateRangeEnd;
  var oldDefaultDays = parsedBlock.defaultDays;
  var effectiveDefaultDays = applyAsDefaultDays
    ? countDaysInclusive_(newStart, newEnd)
    : oldDefaultDays;

  // Kiểm tra các thành viên có ngày vắng rơi ngoài phạm vi mới
  var affectedSummary = [];
  var memberInputs = monthSheet.getRange(startRow + 3, 2, MEMBERS.length, 2).getValues();
  var memberUpdates = [];

  for (var i = 0; i < MEMBERS.length; i++) {
    var mName = MEMBERS[i];
    var curDays = Number(memberInputs[i][0]) || 0;
    var curAbsentText = formatCellText_(memberInputs[i][1]);
    var existingDates = parseAbsentDatesToIsoList_(curAbsentText, monthLabel, oldStart, oldEnd);

    var keptDates = [];
    var removedDates = [];
    for (var k = 0; k < existingDates.length; k++) {
      if (existingDates[k] >= newStart && existingDates[k] <= newEnd) {
        keptDates.push(existingDates[k]);
      } else {
        removedDates.push(existingDates[k]);
      }
    }

    if (removedDates.length > 0) {
      affectedSummary.push(
        mName + ' (' + removedDates.map(formatIsoToShortVi_).join(', ') + ')'
      );
    }

    memberUpdates.push({
      row: startRow + 3 + i,
      name: mName,
      curDays: curDays,
      curAbsentText: curAbsentText,
      keptDates: keptDates,
      removedDates: removedDates,
    });
  }

  if (affectedSummary.length > 0 && !pruneOutOfRange) {
    return {
      ok: false,
      code: 'OUT_OF_RANGE_ABSENT_DATES',
      error:
        'Có thành viên đang có ngày vắng nằm ngoài phạm vi mới: ' +
        affectedSummary.join('; ') +
        '. Hãy xác nhận tự động loại bỏ các ngày ngoài giới hạn.',
    };
  }

  // Ghi giới hạn ngày mới vào hàng R+11
  var startCell = monthSheet.getRange(extraRows.dateRangeRow, 3);
  var endCell = monthSheet.getRange(extraRows.dateRangeRow, 5);
  startCell.setNumberFormat('@');
  endCell.setNumberFormat('@');
  startCell.setValue(newStart);
  endCell.setValue(newEnd);

  // Nếu chọn áp dụng làm Số ngày ở mặc định
  if (applyAsDefaultDays && effectiveDefaultDays !== oldDefaultDays) {
    monthSheet.getRange(startRow, 5).setValue(effectiveDefaultDays);
  }

  // Cập nhật các thành viên bị ảnh hưởng hoặc đang dùng defaultDays cũ
  for (var u = 0; u < memberUpdates.length; u++) {
    var upd = memberUpdates[u];
    if (upd.removedDates.length > 0 && pruneOutOfRange) {
      var newAbsentStr = formatAbsentRangesIso_(upd.keptDates);
      var prunedDays = Math.max(0, effectiveDefaultDays - upd.keptDates.length);
      monthSheet.getRange(upd.row, 2).setValue(prunedDays);
      var cellC = monthSheet.getRange(upd.row, 3);
      cellC.setNumberFormat('@');
      cellC.setValue(newAbsentStr);

      appendAuditLog_(
        auditSheet,
        monthLabel,
        actor,
        'Loại ngày vắng ngoài giới hạn (' + upd.name + ')',
        upd.curDays + ' ngày [' + upd.curAbsentText + ']',
        prunedDays + ' ngày' + (newAbsentStr ? ' [' + newAbsentStr + ']' : ' [không vắng]')
      );
    } else if (applyAsDefaultDays && effectiveDefaultDays !== oldDefaultDays) {
      if (upd.curAbsentText && upd.keptDates.length > 0) {
        monthSheet.getRange(upd.row, 2).setValue(Math.max(0, effectiveDefaultDays - upd.keptDates.length));
      } else if (!upd.curAbsentText && upd.curDays === oldDefaultDays) {
        monthSheet.getRange(upd.row, 2).setValue(effectiveDefaultDays);
      }
    }
  }

  var newAuditText = newStart + ' → ' + newEnd;
  if (applyAsDefaultDays && effectiveDefaultDays !== oldDefaultDays) {
    newAuditText += ' (Ngày ở MĐ: ' + oldDefaultDays + ' → ' + effectiveDefaultDays + ')';
  }

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    'Giới hạn Date Picker ngày vắng',
    oldStart + ' → ' + oldEnd,
    newAuditText
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleUpdateNotes_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = getRequiredSheet_(ss, SHEET_MONTHS);
  var auditSheet = getRequiredSheet_(ss, SHEET_AUDIT);

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();

  var startRow = findMonthBlockRow_(monthSheet, monthLabel);
  if (startRow === -1) {
    return { ok: false, error: 'Không tìm thấy ' + monthLabel + '.' };
  }

  // Cho phép Admin cập nhật ghi chú kể cả khi tháng đang Đã khóa sổ!
  var parsedBlock = parseMonthBlock_(monthSheet, startRow);
  var extraRows = ensureBlockExtraRows_(monthSheet, startRow, parsedBlock);

  var newMonthNote = String(payload.monthNote === undefined || payload.monthNote === null ? '' : payload.monthNote).trim();
  var incomingMemberNotes = payload.memberNotes && typeof payload.memberNotes === 'object' ? payload.memberNotes : {};

  var oldChanges = [];
  var newChanges = [];

  if (parsedBlock.monthNote !== newMonthNote) {
    oldChanges.push('Chung: ' + (parsedBlock.monthNote || '(trống)'));
    newChanges.push('Chung: ' + (newMonthNote || '(trống)'));
  }

  var noteRowValues = [ROW_LABEL_MEMBER_NOTES];
  for (var i = 0; i < MEMBERS.length; i++) {
    var mName = MEMBERS[i];
    var oldVal = parsedBlock.memberNotes[mName] || '';
    var newVal = String(incomingMemberNotes[mName] === undefined || incomingMemberNotes[mName] === null ? '' : incomingMemberNotes[mName]).trim();
    noteRowValues.push(newVal);
    if (oldVal !== newVal) {
      oldChanges.push(mName + ': ' + (oldVal || '(trống)'));
      newChanges.push(mName + ': ' + (newVal || '(trống)'));
    }
  }

  // Ghi ô Ghi chú chung (Col B hàng R+12) và 7 ô Ghi chú riêng (Cols B..H hàng R+14)
  var monthNoteCell = monthSheet.getRange(extraRows.monthNoteRow, 2);
  monthNoteCell.setNumberFormat('@');
  monthNoteCell.setValue(newMonthNote);

  var memberNotesRange = monthSheet.getRange(extraRows.memberNotesRow, 1, 1, 1 + MEMBERS.length);
  memberNotesRange.setNumberFormat('@');
  memberNotesRange.setValues([noteRowValues]);

  if (newChanges.length > 0) {
    appendAuditLog_(
      auditSheet,
      monthLabel,
      actor,
      'Cập nhật ghi chú tháng',
      oldChanges.join(' | '),
      newChanges.join(' | ')
    );
  }

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

function handleCreateMonth_(payload) {
  var check = verifyAdminKey_(payload.adminKey);
  if (!check.ok) return check;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureCoreSheetsExist_(ss);
  var monthSheet = sheets.monthSheet;
  var auditSheet = sheets.auditSheet;

  var monthLabel = String(payload.monthLabel || '').trim();
  var actor = String(payload.actor || ADMIN_MEMBER).trim();

  if (!MONTH_LABEL_REGEX.test(monthLabel)) {
    return { ok: false, error: 'Tên tháng không đúng định dạng "Tháng MM/YYYY".' };
  }

  // Chống tạo trùng tên tháng
  if (findMonthBlockRow_(monthSheet, monthLabel) !== -1) {
    return { ok: false, error: monthLabel + ' đã tồn tại trên Google Sheets!' };
  }

  var defaultDays = Math.max(1, Math.round(Number(payload.defaultDays) || 30));
  var defaultWifiDays = Math.max(1, Math.round(Number(payload.defaultWifiDays) || 30));
  var cleaningFee = Math.max(0, Number(payload.cleaningFee) || 0);
  var electricityWaterFee = Math.max(0, Number(payload.electricityWaterFee) || 0);
  var wifiFee = Math.max(0, Number(payload.wifiFee) || 0);
  var waterUnitPrice = Math.max(0, Number(payload.waterUnitPrice) || 0);

  var fallbackRange = getFallbackDateRange_(monthLabel, defaultDays);
  var dateRangeStart = isValidIsoDate_(String(payload.dateRangeStart || '').trim())
    ? String(payload.dateRangeStart).trim()
    : fallbackRange.start;
  var dateRangeEnd = isValidIsoDate_(String(payload.dateRangeEnd || '').trim())
    ? String(payload.dateRangeEnd).trim()
    : fallbackRange.end;

  if (dateRangeEnd < dateRangeStart) {
    return { ok: false, error: 'Ngày kết thúc chu kỳ phải lớn hơn hoặc bằng ngày bắt đầu.' };
  }

  var lastRow = monthSheet.getLastRow();
  var startRow = lastRow === 0 ? 1 : lastRow + 3; // Cách 2 dòng trống

  writeMonthBlock_(monthSheet, startRow, {
    monthLabel: monthLabel,
    status: 'Đang mở',
    defaultDays: defaultDays,
    defaultWifiDays: defaultWifiDays,
    cleaningFee: cleaningFee,
    electricityWaterFee: electricityWaterFee,
    wifiFee: wifiFee,
    waterUnitPrice: waterUnitPrice,
    dateRangeStart: dateRangeStart,
    dateRangeEnd: dateRangeEnd,
    monthNote: '',
    memberNotes: createEmptyMemberNotes_(),
    memberDays: null,
  });

  appendAuditLog_(
    auditSheet,
    monthLabel,
    actor,
    'Tạo tháng mới',
    '-',
    'Điện nước: ' +
      electricityWaterFee +
      ', Wifi: ' +
      wifiFee +
      ', Vệ sinh: ' +
      cleaningFee +
      ', Giá nước: ' +
      waterUnitPrice +
      ', Ngày MĐ: ' +
      defaultDays +
      ', Chu kỳ: ' +
      dateRangeStart +
      ' → ' +
      dateRangeEnd
  );

  SpreadsheetApp.flush();

  return {
    ok: true,
    data: {
      month: parseMonthBlock_(monthSheet, startRow),
      auditLogs: readAuditLogs_(auditSheet),
    },
  };
}

// ============================================================================
// GHI BLOCK THÁNG VỚI CÔNG THỨC THẬT CỦA GOOGLE SHEETS
// (Tách riêng setValues cho ô Input và setFormula/setFormulas cho ô Công thức
//  để tương thích tuyệt đối với cả Google Sheets locale Việt Nam vi_VN và US!)
// ============================================================================

function writeMonthBlock_(sheet, startRow, cfg) {
  var headerRow = startRow;
  var billRow = startRow + 1;
  var colHeaderRow = startRow + 2;
  var firstMemberRow = startRow + 3;
  var lastMemberRow = firstMemberRow + MEMBERS.length - 1;
  var totalRow = lastMemberRow + 1; // R+10
  var dateRangeRow = totalRow + 1; // R+11
  var memberNotesRow = totalRow + 4; // R+14

  // Row R: Metadata & Trạng thái tháng (Đặt định dạng '@' cho A{R} để không bị ép sang Date!)
  sheet.getRange(headerRow, 1).setNumberFormat('@');
  sheet
    .getRange(headerRow, 1, 1, 12)
    .setValues([
      [
        cfg.monthLabel,
        'Trạng thái',
        cfg.status || 'Đang mở',
        'Số ngày mặc định',
        cfg.defaultDays,
        'Số ngày Wifi mặc định',
        cfg.defaultWifiDays,
        'Đơn vị: nghìn đồng',
        '',
        '',
        '',
        '',
      ],
    ]);

  // Row R+1: Dữ liệu đầu vào hóa đơn (Input: B, D, F, H; Formula: J, L ghi riêng bằng setFormula)
  sheet
    .getRange(billRow, 1, 1, 9)
    .setValues([
      [
        'Tiền vệ sinh',
        cfg.cleaningFee,
        'Tiền điện, nước',
        cfg.electricityWaterFee,
        'Wifi',
        cfg.wifiFee,
        'Đơn giá nước',
        cfg.waterUnitPrice,
        'Tổng bình',
      ],
    ]);
  sheet.getRange(billRow, 11).setValue('Tổng tiền nước');

  // Row R+2: Tiêu đề cột bảng chi tiết
  sheet
    .getRange(colHeaderRow, 1, 1, 12)
    .setValues([
      [
        'Thành viên',
        'Số ngày ở',
        'Ngày vắng',
        'Số ngày Wifi',
        'Tiền điện, nước',
        'Tiền Wifi',
        'Số bình',
        'Tiền nước uống',
        'Tiền vệ sinh',
        'Tổng cần đóng',
        'Trạng thái TT',
        'Thời điểm báo CK',
      ],
    ]);

  // Rows R+3 .. R+9: Ghi phần Input (Cols A..D và Cols K..L) bằng setValues
  var leftInputs = [];
  var rightInputs = [];
  for (var idx = 0; idx < MEMBERS.length; idx++) {
    var name = MEMBERS[idx];
    var days =
      cfg.memberDays && typeof cfg.memberDays[name] === 'number'
        ? cfg.memberDays[name]
        : cfg.defaultDays;
    leftInputs.push([name, days, '', cfg.defaultWifiDays]);
    rightInputs.push(['Chưa đóng', '']);
  }

  sheet.getRange(firstMemberRow, 3, MEMBERS.length, 1).setNumberFormat('@');
  sheet.getRange(firstMemberRow, 12, MEMBERS.length, 1).setNumberFormat('@');
  sheet.getRange(firstMemberRow, 1, MEMBERS.length, 4).setValues(leftInputs);
  sheet.getRange(firstMemberRow, 11, MEMBERS.length, 2).setValues(rightInputs);

  // Row R+10: Nhãn dòng tổng cộng
  sheet.getRange(totalRow, 1).setValue('TỔNG CỘNG');
  sheet.getRange(totalRow, 3).setValue('');
  sheet.getRange(totalRow, 11, 1, 2).setValues([['', '']]);

  // Ghi toàn bộ ô Công thức thật bằng setFormula / setFormulas (chuẩn US -> Sheets tự dịch sang vi_VN)
  applyBlockFormulas_(sheet, startRow);

  // Rows R+11 .. R+14: Giới hạn Date Picker & Ghi chú quản lý
  var fallbackRange = getFallbackDateRange_(cfg.monthLabel, cfg.defaultDays);
  writeBlockExtraRows_(sheet, dateRangeRow, {
    dateRangeStart: cfg.dateRangeStart || fallbackRange.start,
    dateRangeEnd: cfg.dateRangeEnd || fallbackRange.end,
    monthNote: cfg.monthNote || '',
    memberNotes: cfg.memberNotes || createEmptyMemberNotes_(),
  });

  // Trang trí trực quan dễ nhìn trên Google Sheets
  sheet.getRange(headerRow, 1, 1, 12).setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange(billRow, 1, 1, 12).setBackground('#f1f5f9').setFontWeight('bold');
  sheet.getRange(headerRow, 3).setBackground('#fef3c7').setFontColor('#0f172a');
  sheet.getRange(headerRow, 5).setBackground('#fef3c7').setFontColor('#0f172a');
  sheet.getRange(headerRow, 7).setBackground('#fef3c7').setFontColor('#0f172a');
  sheet.getRange(billRow, 2).setBackground('#fef3c7');
  sheet.getRange(billRow, 4).setBackground('#fef3c7');
  sheet.getRange(billRow, 6).setBackground('#fef3c7');
  sheet.getRange(billRow, 8).setBackground('#fef3c7');

  styleHeaderRow_(sheet.getRange(colHeaderRow, 1, 1, 12), '#0f766e');
  sheet.getRange(totalRow, 1, 1, 12).setBackground('#e2e8f0').setFontWeight('bold');
  sheet
    .getRange(headerRow, 1, memberNotesRow - headerRow + 1, 12)
    .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
}

/**
 * Ghi các công thức chuẩn (ROUNDUP, SUM, SUMIFS) tương thích mọi locale Google Sheets.
 * Tự động nhận diện dấu phân tách tham số (';' cho Tiếng Việt vi_VN, ',' cho en_US)
 * và tự thử lại dấu còn lại nếu Google Sheets báo #ERROR!.
 */
function applyBlockFormulas_(sheet, startRow) {
  var ss = sheet.getParent();
  var primarySep = getFormulaArgSep_(ss);
  writeFormulasWithSep_(sheet, startRow, primarySep);
  SpreadsheetApp.flush();

  // Tự kiểm tra thực tế ô E và G (IF & SUMIFS); nếu vẫn #ERROR! thì tự đổi sang dấu phân tách còn lại
  var firstMemberRow = startRow + 3;
  var checkE = String(sheet.getRange(firstMemberRow, 5).getDisplayValue() || '');
  var checkG = String(sheet.getRange(firstMemberRow + 1, 7).getDisplayValue() || '');
  if (checkE.indexOf('#ERROR!') !== -1 || checkG.indexOf('#ERROR!') !== -1) {
    var fallbackSep = primarySep === ';' ? ',' : ';';
    writeFormulasWithSep_(sheet, startRow, fallbackSep);
    SpreadsheetApp.flush();
  }
}

function getFormulaArgSep_(ss) {
  var locale = String(ss.getSpreadsheetLocale() || '').toLowerCase();
  if (
    locale.indexOf('en_') === 0 ||
    locale.indexOf('ja_') === 0 ||
    locale.indexOf('ko_') === 0 ||
    locale.indexOf('zh_') === 0 ||
    locale.indexOf('th_') === 0
  ) {
    return ',';
  }
  return ';';
}

function writeFormulasWithSep_(sheet, startRow, sep) {
  var headerRow = startRow;
  var billRow = startRow + 1;
  var firstMemberRow = startRow + 3;
  var lastMemberRow = firstMemberRow + MEMBERS.length - 1;
  var totalRow = lastMemberRow + 1;

  // Row R+1 formulas: Tổng bình (J) & Tổng tiền nước (L)
  sheet.getRange(billRow, 10).setFormula('=G' + totalRow);
  sheet.getRange(billRow, 12).setFormula('=J' + billRow + '*H' + billRow);

  // Member formulas: Cols E..F (điện nước, Wifi) và Cols H..J (nước uống, vệ sinh, tổng)
  var efFormulas = [];
  var hijFormulas = [];
  for (var idx = 0; idx < MEMBERS.length; idx++) {
    var name = MEMBERS[idx];
    var r = firstMemberRow + idx;
    var isWaterMgr = WATER_MANAGERS.indexOf(name) !== -1;

    var elecFormula =
      '=IF($B$' +
      totalRow +
      '=0' +
      sep +
      '0' +
      sep +
      'ROUNDUP($D$' +
      billRow +
      '*B' +
      r +
      '/$B$' +
      totalRow +
      '))';
    var wifiFormula =
      '=IF($D$' +
      totalRow +
      '=0' +
      sep +
      '0' +
      sep +
      'ROUNDUP($F$' +
      billRow +
      '*D' +
      r +
      '/$D$' +
      totalRow +
      '))';
    efFormulas.push([elecFormula, wifiFormula]);

    if (isWaterMgr) {
      var bottlesFormula =
        '=SUMIFS(' +
        SHEET_WATER +
        '!$E:$E' +
        sep +
        SHEET_WATER +
        '!$B:$B' +
        sep +
        '$A$' +
        headerRow +
        sep +
        SHEET_WATER +
        '!$D:$D' +
        sep +
        'A' +
        r +
        ')';
      sheet.getRange(r, 7).setFormula(bottlesFormula);
    } else {
      sheet.getRange(r, 7).setValue(0);
    }

    var waterCostFormula = isWaterMgr
      ? '=-G' + r + '*$H$' + billRow
      : '=$G$' + totalRow + '*($H$' + billRow + '/5)';
    var cleaningFormula =
      name === ADMIN_MEMBER
        ? '=ROUNDUP($B$' + billRow + '/7)-$B$' + billRow
        : '=ROUNDUP($B$' + billRow + '/7)';
    var totalFormula = '=E' + r + '+F' + r + '+H' + r + '+I' + r;
    hijFormulas.push([waterCostFormula, cleaningFormula, totalFormula]);
  }

  sheet.getRange(firstMemberRow, 5, MEMBERS.length, 2).setFormulas(efFormulas);
  sheet.getRange(firstMemberRow, 8, MEMBERS.length, 3).setFormulas(hijFormulas);

  // Total row formulas (R+10)
  sheet.getRange(totalRow, 2).setFormula('=SUM(B' + firstMemberRow + ':B' + lastMemberRow + ')');
  sheet.getRange(totalRow, 4).setFormula('=SUM(D' + firstMemberRow + ':D' + lastMemberRow + ')');
  sheet.getRange(totalRow, 5, 1, 6).setFormulas([
    [
      '=SUM(E' + firstMemberRow + ':E' + lastMemberRow + ')',
      '=SUM(F' + firstMemberRow + ':F' + lastMemberRow + ')',
      '=SUM(G' + firstMemberRow + ':G' + lastMemberRow + ')',
      '=SUM(H' + firstMemberRow + ':H' + lastMemberRow + ')',
      '=SUM(I' + firstMemberRow + ':I' + lastMemberRow + ')',
      '=SUM(J' + firstMemberRow + ':J' + lastMemberRow + ')',
    ],
  ]);
}

function writeBlockExtraRows_(sheet, dateRangeRow, extra) {
  var monthNoteRow = dateRangeRow + 1;
  var memberNotesHeaderRow = dateRangeRow + 2;
  var memberNotesRow = dateRangeRow + 3;

  // R+11: Giới hạn Date Picker ngày vắng (Input: C, E)
  sheet.getRange(dateRangeRow, 3).setNumberFormat('@');
  sheet.getRange(dateRangeRow, 5).setNumberFormat('@');
  sheet
    .getRange(dateRangeRow, 1, 1, 12)
    .setValues([
      [
        ROW_LABEL_DATE_RANGE,
        'Ngày bắt đầu chu kỳ',
        extra.dateRangeStart,
        'Ngày kết thúc chu kỳ',
        extra.dateRangeEnd,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
    ]);

  // R+12: Ghi chú chung tháng (Input: B)
  sheet.getRange(monthNoteRow, 2).setNumberFormat('@');
  sheet
    .getRange(monthNoteRow, 1, 1, 12)
    .setValues([[ROW_LABEL_MONTH_NOTE, extra.monthNote || '', '', '', '', '', '', '', '', '', '', '']]);

  // R+13: Tiêu đề cột cho Ghi chú riêng (Cols B..H = 7 thành viên)
  var headerArr = [ROW_LABEL_MEMBER_NOTES_HEADER];
  var notesArr = [ROW_LABEL_MEMBER_NOTES];
  for (var i = 0; i < MEMBERS.length; i++) {
    headerArr.push(MEMBERS[i]);
    notesArr.push((extra.memberNotes && extra.memberNotes[MEMBERS[i]]) || '');
  }
  while (headerArr.length < 12) headerArr.push('');
  while (notesArr.length < 12) notesArr.push('');

  sheet.getRange(memberNotesHeaderRow, 1, 1, 12).setValues([headerArr]);
  sheet.getRange(memberNotesRow, 1, 1, 12).setNumberFormat('@');
  sheet.getRange(memberNotesRow, 1, 1, 12).setValues([notesArr]);

  // Trang trí nhẹ cho 4 dòng mở rộng
  sheet.getRange(dateRangeRow, 1, 1, 12).setBackground('#f8fafc').setFontWeight('bold');
  sheet.getRange(dateRangeRow, 3).setBackground('#fef3c7');
  sheet.getRange(dateRangeRow, 5).setBackground('#fef3c7');

  sheet.getRange(monthNoteRow, 1).setBackground('#f8fafc').setFontWeight('bold');
  sheet.getRange(monthNoteRow, 2).setBackground('#fef3c7').setWrap(true);

  sheet.getRange(memberNotesHeaderRow, 1, 1, 8).setBackground('#f1f5f9').setFontWeight('bold');
  sheet.getRange(memberNotesRow, 1).setBackground('#f8fafc').setFontWeight('bold');
  sheet.getRange(memberNotesRow, 2, 1, MEMBERS.length).setBackground('#fef3c7').setWrap(true);
}

/**
 * Đảm bảo 4 dòng mở rộng (Giới hạn ngày + Ghi chú) tồn tại ngay dưới dòng TỔNG CỘNG (R+10).
 * Tương thích ngược hoàn toàn với block cũ chỉ có 11 dòng (R..R+10).
 */
function ensureBlockExtraRows_(sheet, startRow, parsedBlock) {
  var existing = locateBlockExtraRows_(sheet, startRow);
  if (
    existing.dateRangeRow !== -1 &&
    existing.monthNoteRow !== -1 &&
    existing.memberNotesRow !== -1
  ) {
    return existing;
  }

  var totalRow = startRow + 10;
  var targetDateRangeRow = totalRow + 1;
  var lastRow = sheet.getLastRow();

  if (lastRow > totalRow) {
    var checkCount = Math.min(4, lastRow - totalRow);
    var nextRange = sheet.getRange(totalRow + 1, 1, checkCount, 1);
    var nextColA = nextRange.getValues();
    var nextDisplayA = nextRange.getDisplayValues();
    var hasCollision = false;
    for (var i = 0; i < nextColA.length; i++) {
      var label = formatMonthLabelCell_(nextColA[i][0], nextDisplayA[i][0]);
      if (
        label &&
        label !== ROW_LABEL_DATE_RANGE &&
        label !== ROW_LABEL_MONTH_NOTE &&
        label !== ROW_LABEL_MEMBER_NOTES_HEADER &&
        label !== ROW_LABEL_MEMBER_NOTES
      ) {
        hasCollision = true;
        break;
      }
    }
    if (hasCollision) {
      sheet.insertRowsAfter(totalRow, 4);
    }
  }

  writeBlockExtraRows_(sheet, targetDateRangeRow, {
    dateRangeStart: parsedBlock.dateRangeStart,
    dateRangeEnd: parsedBlock.dateRangeEnd,
    monthNote: parsedBlock.monthNote,
    memberNotes: parsedBlock.memberNotes,
  });

  return {
    dateRangeRow: targetDateRangeRow,
    monthNoteRow: targetDateRangeRow + 1,
    memberNotesHeaderRow: targetDateRangeRow + 2,
    memberNotesRow: targetDateRangeRow + 3,
  };
}

function locateBlockExtraRows_(sheet, startRow) {
  var result = {
    dateRangeRow: -1,
    monthNoteRow: -1,
    memberNotesHeaderRow: -1,
    memberNotesRow: -1,
  };
  var totalRow = startRow + 10;
  var lastRow = sheet.getLastRow();
  if (lastRow <= totalRow) return result;

  var scanLimit = Math.min(lastRow - totalRow, 6);
  var scanRange = sheet.getRange(totalRow + 1, 1, scanLimit, 1);
  var colA = scanRange.getValues();
  var displayA = scanRange.getDisplayValues();
  var consecutiveEmpty = 0;

  for (var i = 0; i < colA.length; i++) {
    var rowNum = totalRow + 1 + i;
    var label = formatMonthLabelCell_(colA[i][0], displayA[i][0]);
    if (!label) {
      consecutiveEmpty++;
      if (consecutiveEmpty >= 2) break;
      continue;
    }
    consecutiveEmpty = 0;
    if (MONTH_LABEL_REGEX.test(label)) {
      break; // Đụng block tháng tiếp theo
    }
    if (label === ROW_LABEL_DATE_RANGE) {
      result.dateRangeRow = rowNum;
    } else if (label === ROW_LABEL_MONTH_NOTE) {
      result.monthNoteRow = rowNum;
    } else if (label === ROW_LABEL_MEMBER_NOTES_HEADER) {
      result.memberNotesHeaderRow = rowNum;
    } else if (label === ROW_LABEL_MEMBER_NOTES) {
      result.memberNotesRow = rowNum;
    }
  }
  return result;
}

// ============================================================================
// ĐỌC & PARSE DỮ LIỆU TỪ 3 TAB
// ============================================================================

function readAllData_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var monthSheet = ss.getSheetByName(SHEET_MONTHS);
  var waterSheet = ss.getSheetByName(SHEET_WATER);
  var auditSheet = ss.getSheetByName(SHEET_AUDIT);

  var months = [];
  if (monthSheet && monthSheet.getLastRow() > 0) {
    var colARange = monthSheet.getRange(1, 1, monthSheet.getLastRow(), 1);
    var colA = colARange.getValues();
    var displayA = colARange.getDisplayValues();
    for (var r = 0; r < colA.length; r++) {
      var val = formatMonthLabelCell_(colA[r][0], displayA[r][0]);
      if (MONTH_LABEL_REGEX.test(val)) {
        months.push(parseMonthBlock_(monthSheet, r + 1));
      }
    }
  }

  var waterLogs = waterSheet ? readWaterLogs_(waterSheet) : [];
  var auditLogs = auditSheet ? readAuditLogs_(auditSheet) : [];

  return {
    months: months,
    waterLogs: waterLogs,
    auditLogs: auditLogs,
  };
}

function parseMonthBlock_(sheet, startRow) {
  var coreHeight = 3 + MEMBERS.length; // Header + Bills + ColHeaders + 7 Members = 10 rows
  var coreRange = sheet.getRange(startRow, 1, coreHeight, 12);
  var values = coreRange.getValues();
  var displays = coreRange.getDisplayValues();

  var metaRow = values[0];
  var billRow = values[1];

  var monthLabel = formatMonthLabelCell_(metaRow[0], displays[0][0]);
  var rawStatus = String(metaRow[2] || 'Đang mở').trim();
  var status = rawStatus === 'Đã khóa sổ' ? 'Đã khóa sổ' : 'Đang mở';
  var defaultDays = Number(metaRow[4]) || 28;
  var defaultWifiDays = Number(metaRow[6]) || 30;

  var cleaningFee = Number(billRow[1]) || 0;
  var electricityWaterFee = Number(billRow[3]) || 0;
  var wifiFee = Number(billRow[5]) || 0;
  var waterUnitPrice = Number(billRow[7]) || 0;

  // Đọc các dòng mở rộng (Giới hạn ngày + Ghi chú) với fallback tương thích ngược cho block cũ
  var fallbackRange = getFallbackDateRange_(monthLabel, defaultDays);
  var dateRangeStart = fallbackRange.start;
  var dateRangeEnd = fallbackRange.end;
  var monthNote = '';
  var memberNotes = createEmptyMemberNotes_();

  var extraRows = locateBlockExtraRows_(sheet, startRow);
  if (extraRows.dateRangeRow !== -1) {
    var rangeVals = sheet.getRange(extraRows.dateRangeRow, 1, 1, 6).getValues()[0];
    var parsedStart = formatCellDateIso_(rangeVals[2]);
    var parsedEnd = formatCellDateIso_(rangeVals[4]);
    if (isValidIsoDate_(parsedStart)) dateRangeStart = parsedStart;
    if (isValidIsoDate_(parsedEnd)) dateRangeEnd = parsedEnd;
    if (dateRangeEnd < dateRangeStart) {
      dateRangeStart = fallbackRange.start;
      dateRangeEnd = fallbackRange.end;
    }
  }
  if (extraRows.monthNoteRow !== -1) {
    monthNote = formatCellText_(sheet.getRange(extraRows.monthNoteRow, 2).getValue());
  }
  if (extraRows.memberNotesRow !== -1) {
    var noteVals = sheet.getRange(extraRows.memberNotesRow, 2, 1, MEMBERS.length).getValues()[0];
    for (var n = 0; n < MEMBERS.length; n++) {
      memberNotes[MEMBERS[n]] = formatCellText_(noteVals[n]);
    }
  }

  var members = [];
  for (var i = 0; i < MEMBERS.length; i++) {
    var row = values[3 + i];
    var name = String(row[0] || MEMBERS[i]).trim();
    var rawPayStatus = String(row[10] || 'Chưa đóng').trim();
    var paymentStatus =
      rawPayStatus === 'Đã đóng' || rawPayStatus === 'Chờ xác nhận' ? rawPayStatus : 'Chưa đóng';

    members.push({
      name: name,
      daysStayed: Number(row[1]) || 0,
      absentDatesText: formatCellText_(row[2]),
      wifiDays: Number(row[3]) || defaultWifiDays,
      paymentStatus: paymentStatus,
      paymentReportedAt: formatCellText_(row[11]),
      sheetComputed: {
        electricityWater: Number(row[4]) || 0,
        wifi: Number(row[5]) || 0,
        waterBottles: Number(row[6]) || 0,
        water: Number(row[7]) || 0,
        cleaning: Number(row[8]) || 0,
        total: Number(row[9]) || 0,
      },
    });
  }

  return {
    monthLabel: monthLabel,
    status: status,
    defaultDays: defaultDays,
    defaultWifiDays: defaultWifiDays,
    cleaningFee: cleaningFee,
    electricityWaterFee: electricityWaterFee,
    wifiFee: wifiFee,
    waterUnitPrice: waterUnitPrice,
    dateRangeStart: dateRangeStart,
    dateRangeEnd: dateRangeEnd,
    monthNote: monthNote,
    memberNotes: memberNotes,
    members: members,
  };
}

function readWaterLogs_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var range = sheet.getRange(2, 1, lastRow - 1, 6);
  var values = range.getValues();
  var displays = range.getDisplayValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;
    out.push({
      id: id,
      monthLabel: formatMonthLabelCell_(row[1], displays[i][1]),
      date: formatCellDateIso_(row[2]),
      member: String(row[3] || '').trim(),
      bottles: Number(row[4]) || 0,
      updatedAt: formatCellText_(row[5]),
    });
  }
  return out;
}

function readAuditLogs_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var range = sheet.getRange(2, 1, lastRow - 1, 6);
  var values = range.getValues();
  var displays = range.getDisplayValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && !row[3]) continue;
    out.push({
      timestamp: formatCellText_(row[0]),
      monthLabel: formatMonthLabelCell_(row[1], displays[i][1]),
      actor: String(row[2] || '').trim(),
      category: String(row[3] || '').trim(),
      oldValue: formatCellText_(row[4]),
      newValue: formatCellText_(row[5]),
    });
  }
  return out.reverse(); // Mới nhất lên đầu
}

// ============================================================================
// HELPERS
// ============================================================================

function createEmptyMemberNotes_() {
  var obj = {};
  for (var i = 0; i < MEMBERS.length; i++) {
    obj[MEMBERS[i]] = '';
  }
  return obj;
}

/**
 * Xử lý trường hợp Google Sheets (đặc biệt locale vi_VN) tự động chuyển
 * chuỗi "Tháng 12/2026" thành đối tượng Date (01/12/2026).
 */
function formatMonthLabelCell_(val, displayVal) {
  var disp = String(displayVal || '').trim();
  if (MONTH_LABEL_REGEX.test(disp)) {
    return disp;
  }
  if (val instanceof Date) {
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
    var mm = Utilities.formatDate(val, tz, 'MM');
    var yyyy = Utilities.formatDate(val, tz, 'yyyy');
    return 'Tháng ' + mm + '/' + yyyy;
  }
  return String(val === null || val === undefined ? '' : val).trim();
}

function normalizeMonthTextColumn_(sheet, colIndex, startRow) {
  var lastRow = sheet.getLastRow();
  if (lastRow < startRow) return;
  var range = sheet.getRange(startRow, colIndex, lastRow - startRow + 1, 1);
  var vals = range.getValues();
  var disps = range.getDisplayValues();
  var needsUpdate = false;
  var fixed = [];
  for (var i = 0; i < vals.length; i++) {
    var lbl = formatMonthLabelCell_(vals[i][0], disps[i][0]);
    if (vals[i][0] instanceof Date) {
      needsUpdate = true;
    }
    fixed.push([lbl]);
  }
  if (needsUpdate) {
    range.setNumberFormat('@');
    range.setValues(fixed);
  }
}

function verifyAdminKey_(providedKey) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!expected) {
    return {
      ok: false,
      code: 'ADMIN_KEY_NOT_SET',
      error:
        'Chưa cấu hình ADMIN_KEY trong Apps Script (Project Settings -> Script Properties).',
    };
  }
  if (!providedKey || String(providedKey) !== String(expected)) {
    return {
      ok: false,
      code: 'INVALID_ADMIN_KEY',
      error: 'Mã khóa quản lý (ADMIN_KEY) không đúng.',
    };
  }
  return { ok: true };
}

function findMonthBlockRow_(sheet, monthLabel) {
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) return -1;
  var target = String(monthLabel || '').trim().toLowerCase();
  var colARange = sheet.getRange(1, 1, lastRow, 1);
  var colA = colARange.getValues();
  var displayA = colARange.getDisplayValues();
  for (var r = 0; r < colA.length; r++) {
    var label = formatMonthLabelCell_(colA[r][0], displayA[r][0]).toLowerCase();
    if (label === target) {
      return r + 1;
    }
  }
  return -1;
}

function getRequiredSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('Không tìm thấy tab "' + name + '". Hãy chạy hàm initSheets() trước.');
  }
  return sheet;
}

function appendAuditLog_(sheet, monthLabel, actor, category, oldValue, newValue) {
  var nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, 2).setNumberFormat('@');
  sheet
    .getRange(nextRow, 1, 1, 6)
    .setValues([[formatNow_(), monthLabel, actor, category, String(oldValue), String(newValue)]]);
}

function styleHeaderRow_(range, bgHex) {
  range.setBackground(bgHex).setFontColor('#ffffff').setFontWeight('bold');
}

function pad2_(n) {
  return n < 10 ? '0' + n : String(n);
}

function getDaysInMonth_(year, month) {
  return new Date(year, month, 0).getDate();
}

function isValidIsoDate_(str) {
  var m = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  var y = Number(m[1]);
  var mo = Number(m[2]);
  var d = Number(m[3]);
  if (mo < 1 || mo > 12) return false;
  return d >= 1 && d <= getDaysInMonth_(y, mo);
}

function toIsoDate_(y, m, d) {
  return y + '-' + pad2_(m) + '-' + pad2_(d);
}

function formatIsoToShortVi_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return m[3] + '/' + m[2];
}

function formatIsoToFullVi_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return m[3] + '/' + m[2] + '/' + m[1];
}

function getFallbackDateRange_(monthLabel, defaultDays) {
  var m = String(monthLabel || '').match(/(\d{1,2})\s*\/\s*(\d{4})/);
  var now = new Date();
  var month = m ? Number(m[1]) : now.getMonth() + 1;
  var year = m ? Number(m[2]) : now.getFullYear();
  var maxDay = getDaysInMonth_(year, month);
  var endDay = defaultDays && defaultDays >= 1 && defaultDays <= maxDay ? defaultDays : maxDay;
  return {
    start: toIsoDate_(year, month, 1),
    end: toIsoDate_(year, month, endDay),
  };
}

function countDaysInclusive_(startIso, endIso) {
  var a = startIso.split('-').map(Number);
  var b = endIso.split('-').map(Number);
  var d1 = Date.UTC(a[0], a[1] - 1, a[2]);
  var d2 = Date.UTC(b[0], b[1] - 1, b[2]);
  if (d2 < d1) return 0;
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
}

function formatNow_() {
  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
}

function formatCellDateIso_(val) {
  if (val instanceof Date) {
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val || '').trim();
}

function formatCellText_(val) {
  if (val instanceof Date) {
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd HH:mm');
  }
  return String(val === null || val === undefined ? '' : val).trim();
}

function parseAbsentDatesToIsoList_(text, monthLabel, rangeStart, rangeEnd) {
  if (!text) return [];
  var m = String(monthLabel || '').match(/(\d{1,2})\s*\/\s*(\d{4})/);
  var fallbackYear = m ? Number(m[2]) : new Date().getFullYear();
  var fallbackMonth = m ? Number(m[1]) : new Date().getMonth() + 1;

  var startParts = isValidIsoDate_(rangeStart) ? rangeStart.split('-').map(Number) : null;
  var endParts = isValidIsoDate_(rangeEnd) ? rangeEnd.split('-').map(Number) : null;

  function resolveYear(day, month) {
    if (startParts && endParts) {
      var years = [startParts[0], endParts[0], fallbackYear];
      for (var i = 0; i < years.length; i++) {
        var cand = toIsoDate_(years[i], month, day);
        if (isValidIsoDate_(cand) && cand >= rangeStart && cand <= rangeEnd) {
          return years[i];
        }
      }
      var mid =
        (Date.UTC(startParts[0], startParts[1] - 1, startParts[2]) +
          Date.UTC(endParts[0], endParts[1] - 1, endParts[2])) /
        2;
      var bestY = fallbackYear;
      var bestDist = Infinity;
      var probe = [fallbackYear - 1, fallbackYear, fallbackYear + 1];
      for (var p = 0; p < probe.length; p++) {
        var y = probe[p];
        if (!isValidIsoDate_(toIsoDate_(y, month, day))) continue;
        var dist = Math.abs(Date.UTC(y, month - 1, day) - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestY = y;
        }
      }
      return bestY;
    }
    return fallbackYear;
  }

  function parseTok(tok) {
    var t = tok.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) && isValidIsoDate_(t)) {
      var p = t.split('-').map(Number);
      return new Date(p[0], p[1] - 1, p[2]);
    }
    var dm = t.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (dm) {
      var d = Number(dm[1]);
      var mo = Number(dm[2]);
      var y = resolveYear(d, mo);
      return isValidIsoDate_(toIsoDate_(y, mo, d)) ? new Date(y, mo - 1, d) : null;
    }
    var dmy = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) {
      var iso = toIsoDate_(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
      return isValidIsoDate_(iso) ? new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])) : null;
    }
    var dayOnly = t.match(/^(\d{1,2})$/);
    if (dayOnly) {
      var iso2 = toIsoDate_(fallbackYear, fallbackMonth, Number(dayOnly[1]));
      return isValidIsoDate_(iso2) ? new Date(fallbackYear, fallbackMonth - 1, Number(dayOnly[1])) : null;
    }
    return null;
  }

  var set = {};
  var parts = String(text).split(/[,;]+/);
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i].trim();
    if (!p) continue;
    var isoRange = p.match(/^(\d{4}-\d{2}-\d{2})\s*[–—-]\s*(\d{4}-\d{2}-\d{2})$/);
    var range = isoRange ? [isoRange[1], isoRange[2]] : p.split(/\s*(?:[–—-]|đến)\s*/i);
    if (range.length === 2 && !/^\d{4}-\d{2}-\d{2}$/.test(p)) {
      var d1 = parseTok(range[0]);
      var d2 = parseTok(range[1]);
      if (d1 && d2) {
        if (d1 > d2) {
          var tmp = d1;
          d1 = d2;
          d2 = tmp;
        }
        var cur = new Date(d1.getTime());
        while (cur <= d2) {
          set[toIsoDate_(cur.getFullYear(), cur.getMonth() + 1, cur.getDate())] = true;
          cur.setDate(cur.getDate() + 1);
        }
        continue;
      }
    }
    var single = parseTok(p);
    if (single) {
      set[toIsoDate_(single.getFullYear(), single.getMonth() + 1, single.getDate())] = true;
    }
  }
  return Object.keys(set).sort();
}

function formatAbsentRangesIso_(sortedIsoDates) {
  if (!sortedIsoDates || sortedIsoDates.length === 0) return '';
  var groups = [];
  var start = sortedIsoDates[0];
  var end = sortedIsoDates[0];

  for (var i = 1; i < sortedIsoDates.length; i++) {
    var curr = sortedIsoDates[i];
    if (countDaysInclusive_(end, curr) === 2) {
      end = curr;
    } else {
      groups.push(
        start === end
          ? formatIsoToShortVi_(start)
          : formatIsoToShortVi_(start) + '–' + formatIsoToShortVi_(end)
      );
      start = curr;
      end = curr;
    }
  }
  groups.push(
    start === end
      ? formatIsoToShortVi_(start)
      : formatIsoToShortVi_(start) + '–' + formatIsoToShortVi_(end)
  );
  return groups.join(', ');
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
