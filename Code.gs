/**
 * Sổ đánh giá năng lực HK2 – nơi lưu dữ liệu bằng Google Sheet.
 * Cách dùng: dán tệp này vào Apps Script của một Google Sheet, đổi TOKEN,
 * rồi Triển khai → Ứng dụng web (Thực thi: Tôi; Truy cập: Bất kỳ ai).
 */
const TOKEN = 'DOI-MA-BI-MAT-NAY';   // Cô đổi thành mã bí mật riêng, nhập đúng mã này trong mục Cài đặt của app
const SHEET = 'DuLieu';              // Sheet lưu dữ liệu gốc của app, không sửa tay
const REPORT = 'KetQua';             // Sheet bảng kết quả dễ đọc (tạo bằng menu)
const META = '_Nhan';                // Sheet ẩn lưu tên tiêu chí, tên bài để dựng bảng từng lớp – môn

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
    let old = null;
    if (i >= 0) { try { old = JSON.parse(s.getRange(i + 2, 5).getValue()); } catch (err) {} }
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
    try { capNhatBang_(b, old); } catch (err) {}   // bảng từng lớp – môn; lỗi ở đây không làm mất dữ liệu đã lưu
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/** Menu trong Google Sheet để làm mới bảng kết quả dễ đọc. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Sổ đánh giá')
    .addItem('Làm mới các bảng lớp – môn', 'lamMoiTatCaBang')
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

/* ---------- Bảng từng lớp – môn: mỗi tab là 1 lớp và 1 môn ---------- */
function meta_() {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(META);
  if (!s) { s = ss.insertSheet(META); s.appendRow(['key', 'value']); s.hideSheet(); }
  return s;
}
function metaGet_() {
  const s = meta_(), n = s.getLastRow() - 1, m = {};
  if (n > 0) s.getRange(2, 1, n, 2).getValues().forEach(function (r) { m[String(r[0])] = String(r[1]); });
  return m;
}
function metaSet_(obj) {
  const s = meta_(), n = s.getLastRow() - 1;
  const vals = n > 0 ? s.getRange(2, 1, n, 2).getValues() : [];
  const idx = {}; vals.forEach(function (r, i) { idx[String(r[0])] = i; });
  let changed = false; const add = [];
  Object.keys(obj).forEach(function (k) {
    const v = String(obj[k]);
    if (k in idx) { if (String(vals[idx[k]][1]) !== v) { vals[idx[k]][1] = v; changed = true; } }
    else add.push([k, v]);
  });
  if (changed) s.getRange(2, 1, vals.length, 2).setValues(vals);
  if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, 2).setValues(add);
}
function progOf_(lessonId) { return String(lessonId || '').split('.').slice(0, 2).join('.'); }

function capNhatBang_(b, old) {
  if (b.kind === 'mark') {
    const m = b.action === 'put' ? b.data : old;
    if (!m || !m.classId || !m.lessonId) return;
    const v = b.view;
    if (v && b.action === 'put') {
      const o = {};
      o['p:' + progOf_(m.lessonId)] = v.progName || progOf_(m.lessonId);
      o['l:' + m.lessonId] = v.bai || m.lessonId;
      o['o:' + m.lessonId] = (v.crit || []).map(function (x) { return x[0]; }).join(',');
      (v.crit || []).forEach(function (x) { o['c:' + x[0]] = x[1]; });
      metaSet_(o);
    }
    dungBang_(m.classId, progOf_(m.lessonId));
  } else if (b.kind === 'class' && b.action === 'put') {
    const cid = String(b.key), progs = {};
    rows_().forEach(function (r) {
      if (r[1] !== 'mark' || String(r[2]) !== cid) return;
      try { progs[progOf_(JSON.parse(r[4]).lessonId)] = 1; } catch (e) {}
    });
    Object.keys(progs).forEach(function (p) { dungBang_(cid, p); });
  }
}

function tenTab_(ss, name, keepId) {
  let base = name.replace(/[\[\]\*\?\/\\:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Lớp';
  let n = base, k = 2;
  while (true) {
    const sh = ss.getSheetByName(n);
    if (!sh || sh.getSheetId() === keepId) return n;
    n = base + ' (' + (k++) + ')';
  }
}

function dungBang_(classId, prog) {
  const ss = SpreadsheetApp.getActive();
  const data = rows_(), meta = metaGet_();
  let cls = null; const marks = [];
  data.forEach(function (r) {
    if (r[1] === 'class' && String(r[0]) === classId) { try { cls = JSON.parse(r[4]); } catch (e) {} }
    if (r[1] === 'mark' && String(r[2]) === classId) {
      try { const m = JSON.parse(r[4]); if (progOf_(m.lessonId) === prog) marks.push(m); } catch (e) {}
    }
  });
  if (!cls) return;
  marks.sort(function (a, b) { return (a.date + a.lessonId) < (b.date + b.lessonId) ? -1 : 1; });
  const progName = meta['p:' + prog] || prog;
  const name = cls.name + ' - ' + progName;

  // Tìm tab cũ theo mã, đổi tên nếu lớp đổi tên
  const tabKey = 'tab:' + classId + '|' + prog;
  let sh = null;
  if (meta[tabKey]) ss.getSheets().forEach(function (x) { if (String(x.getSheetId()) === meta[tabKey]) sh = x; });
  if (!sh) { sh = ss.insertSheet(tenTab_(ss, name, -1)); const o = {}; o[tabKey] = String(sh.getSheetId()); metaSet_(o); }
  else if (sh.getName() !== name) sh.setName(tenTab_(ss, name, sh.getSheetId()));

  // Dựng bảng: hàng = học sinh; mỗi buổi chấm là một nhóm cột tiêu chí + ghi chú
  const studs = cls.students || [];
  const h1 = ['STT', 'Học sinh'], h2 = ['', ''], groups = [];
  marks.forEach(function (m) {
    const lv = m.levels || {}, notes = m.notes || {};
    const used = {};
    Object.keys(lv).forEach(function (sid) { Object.keys(lv[sid] || {}).forEach(function (c) { if (lv[sid][c]) used[c] = 1; }); });
    const order = (meta['o:' + m.lessonId] || '').split(',').filter(String);
    let cols = order.filter(function (c) { return used[c]; });
    Object.keys(used).sort().forEach(function (c) { if (cols.indexOf(c) < 0) cols.push(c); });
    const hasNote = studs.some(function (st) { return notes[st.id]; });
    if (!cols.length && !hasNote) return;
    const d = String(m.date).split('-'); const ngay = d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : m.date;
    groups.push({ m: m, cols: cols, start: h1.length, width: cols.length + 1 });
    h1.push(ngay + ' · ' + (meta['l:' + m.lessonId] || m.lessonId));
    for (let i = 1; i < cols.length + 1; i++) h1.push('');
    cols.forEach(function (c) { h2.push(meta['c:' + c] || c); });
    h2.push('Ghi chú');
  });
  const body = studs.map(function (st, i) {
    const row = [i + 1, st.name];
    groups.forEach(function (g) {
      const lv = (g.m.levels || {})[st.id] || {};
      g.cols.forEach(function (c) { row.push(lv[c] || ''); });
      row.push((g.m.notes || {})[st.id] || '');
    });
    return row;
  });
  sh.clear(); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  const out = [h1, h2].concat(body);
  if (!groups.length) out[0][2] = 'Chưa có kết quả chấm của lớp này ở môn ' + progName;
  const w = Math.max.apply(null, out.map(function (r) { return r.length; }));
  out.forEach(function (r) { while (r.length < w) r.push(''); });
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  sh.getRange(1, 1, out.length, w).setValues(out);
  sh.setFrozenRows(2); sh.setFrozenColumns(2);
  sh.getRange(1, 1, 2, w).setFontWeight('bold').setWrap(true).setVerticalAlignment('top');
  groups.forEach(function (g) {
    if (g.width > 1) sh.getRange(1, g.start + 1, 1, g.width).merge();
    sh.getRange(1, g.start + 1, out.length, g.width).setBorder(null, true, null, true, null, null);
  });
  if (body.length && w > 2) {
    const bg = body.map(function (r) { const x = r.slice(); while (x.length < w) x.push(''); return x.map(function (v) {
      return v === 'HTT' ? '#d9ead3' : v === 'HT' ? '#fff2cc' : v === 'CHT' ? '#f4cccc' : null; }); });
    sh.getRange(3, 1, body.length, w).setBackgrounds(bg);
  }
  if (w > 2) sh.setColumnWidths(3, w - 2, 110);
  sh.setColumnWidth(2, 170);
  sh.setRowHeight(2, 90);
}

/** Menu: dựng lại toàn bộ các tab lớp – môn từ dữ liệu gốc. */
function lamMoiTatCaBang() {
  const pairs = {};
  rows_().forEach(function (r) {
    if (r[1] !== 'mark') return;
    try { const m = JSON.parse(r[4]); pairs[m.classId + '|' + progOf_(m.lessonId)] = [m.classId, progOf_(m.lessonId)]; } catch (e) {}
  });
  Object.keys(pairs).forEach(function (k) { dungBang_(pairs[k][0], pairs[k][1]); });
}
