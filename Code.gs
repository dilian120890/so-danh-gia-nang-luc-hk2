/**
 * Sổ đánh giá năng lực HK2 – nơi lưu dữ liệu bằng Google Sheet.
 * Cách dùng: dán tệp này vào Apps Script của một Google Sheet, đổi TOKEN,
 * rồi Triển khai → Ứng dụng web (Thực thi: Tôi; Truy cập: Bất kỳ ai).
 */
const TOKEN = 'DOI-MA-BI-MAT-NAY';   // Cô đổi thành mã bí mật riêng, nhập đúng mã này trong mục Cài đặt của app
const SHEET = 'DuLieu';              // Sheet lưu dữ liệu gốc của app, không sửa tay
const REPORT = 'KetQua';             // Sheet bảng kết quả dễ đọc (tạo bằng menu)

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.appendRow(['key', 'kind', 'classId', 'updated', 'json']);
    s.setFrozenRows(1);
  }
  return s;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function rows_() {
  const s = sheet_();
  const n = s.getLastRow() - 1;
  return n > 0 ? s.getRange(2, 1, n, 5).getValues() : [];
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.token !== TOKEN) return out_({ ok: false, error: 'token' });
  if (p.action === 'ping') return out_({ ok: true });
  if (p.action === 'list') {
    const items = [];
    rows_().forEach(function (r) {
      if (r[1] === p.kind && (!p.classId || r[2] === p.classId)) {
        try { items.push({ key: String(r[0]), data: JSON.parse(r[4]) }); } catch (err) {}
      }
    });
    return out_({ ok: true, items: items });
  }
  return out_({ ok: false, error: 'action' });
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'json' }); }
  if (b.token !== TOKEN) return out_({ ok: false, error: 'token' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const s = sheet_();
    const keys = rows_().map(function (r) { return String(r[0]); });
    const i = keys.indexOf(String(b.key));
    if (b.action === 'put') {
      const json = JSON.stringify(b.data);
      if (json.length > 49000) return out_({ ok: false, error: 'qua-lon' });
      const row = [String(b.key), b.kind, b.classId || '', new Date(), json];
      if (i >= 0) s.getRange(i + 2, 1, 1, 5).setValues([row]); else s.appendRow(row);
    } else if (b.action === 'delete') {
      if (i >= 0) s.deleteRow(i + 2);
    } else {
      return out_({ ok: false, error: 'action' });
    }
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/** Menu trong Google Sheet để làm mới bảng kết quả dễ đọc. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Sổ đánh giá')
    .addItem('Làm mới bảng KetQua', 'lamMoiKetQua')
    .addToUi();
}

function lamMoiKetQua() {
  const data = rows_();
  const classes = {};
  data.forEach(function (r) { if (r[1] === 'class') { try { const c = JSON.parse(r[4]); classes[c.id] = c; } catch (e) {} } });
  const out = [['Ngày', 'Lớp', 'Học sinh', 'Mã tiết', 'Mã tiêu chí', 'Mức', 'Ghi chú của buổi']];
  data.forEach(function (r) {
    if (r[1] !== 'mark') return;
    let m; try { m = JSON.parse(r[4]); } catch (e) { return; }
    const c = classes[m.classId] || { name: '(lớp đã xóa)', students: [] };
    c.students.forEach(function (st) {
      const lv = (m.levels || {})[st.id] || {};
      const note = (m.notes || {})[st.id] || '';
      const ids = Object.keys(lv);
      if (!ids.length && note) out.push([m.date, c.name, st.name, m.lessonId, '', '', note]);
      ids.forEach(function (cid, k) { out.push([m.date, c.name, st.name, m.lessonId, cid, lv[cid], k === 0 ? note : '']); });
    });
  });
  const ss = SpreadsheetApp.getActive();
  const s = ss.getSheetByName(REPORT) || ss.insertSheet(REPORT);
  s.clearContents();
  s.getRange(1, 1, out.length, out[0].length).setValues(out);
  s.setFrozenRows(1);
}
