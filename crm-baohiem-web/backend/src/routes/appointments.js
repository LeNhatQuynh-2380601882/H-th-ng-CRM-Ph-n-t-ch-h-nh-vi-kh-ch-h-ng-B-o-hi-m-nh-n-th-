const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, assertAccess } = require('../middleware/rbac');

const router = express.Router();
router.use(authenticate);

// FR-35, FR-36: Danh sách lịch hẹn (lọc theo khoảng thời gian, trạng thái)
router.get('/', (req, res) => {
  const db = getDb();
  const { from, to, trangThai, maNV } = req.query;
  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('lh.MaNV = ?');
    params.push(req.user.MaNV);
  } else if (maNV) {
    conds.push('lh.MaNV = ?');
    params.push(Number(maNV));
  }

  if (trangThai) {
    conds.push('lh.TrangThai = ?');
    params.push(trangThai);
  }
  if (from) {
    conds.push('lh.ThoiGianHen >= ?');
    params.push(`${from} 00:00:00`);
  }
  if (to) {
    conds.push('lh.ThoiGianHen <= ?');
    params.push(`${to} 23:59:59`);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const data = db
    .prepare(`
      SELECT lh.*, nv.HoTen AS TenNV,
             COALESCE(kh.HoTen, l.HoTen) AS TenDoiTuong,
             COALESCE(kh.SoDienThoai, l.SoDienThoai) AS SoDienThoai
      FROM LICH_HEN lh
      JOIN NHAN_VIEN nv ON nv.MaNV = lh.MaNV
      LEFT JOIN KHACH_HANG kh ON kh.MaKH = lh.MaKH
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaKHTN = lh.MaKHTN
      ${where}
      ORDER BY lh.ThoiGianHen ASC
    `)
    .all(...params);

  return res.json({ data });
});

// FR-35: Tạo lịch hẹn
router.post('/', (req, res) => {
  const { ThoiGianHen, NoiDung, MaKHTN, MaKH, MaNV } = req.body || {};
  if (!ThoiGianHen || !NoiDung || !String(NoiDung).trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập thời gian hẹn và nội dung.' });
  }
  if (!MaKHTN && !MaKH) {
    return res.status(400).json({ error: 'Lịch hẹn phải gắn với ít nhất một Lead hoặc Khách hàng.' });
  }

  const db = getDb();
  if (MaKHTN) {
    const lead = db.prepare('SELECT MaNV FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(Number(MaKHTN));
    if (!lead) return res.status(404).json({ error: 'Không tìm thấy Lead.' });
    assertAccess(req.user, lead.MaNV);
  }
  if (MaKH) {
    const kh = db.prepare('SELECT MaNV FROM KHACH_HANG WHERE MaKH = ?').get(Number(MaKH));
    if (!kh) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
    assertAccess(req.user, kh.MaNV);
  }

  const assignedMaNV = isManager(req.user) && MaNV ? Number(MaNV) : req.user.MaNV;
  const formattedTime = String(ThoiGianHen).replace('T', ' ').slice(0, 19);

  const result = db
    .prepare(`
      INSERT INTO LICH_HEN (ThoiGianHen, NoiDung, TrangThai, MaKHTN, MaKH, MaNV)
      VALUES (?, ?, 'SapToi', ?, ?, ?)
    `)
    .run(formattedTime, String(NoiDung).trim(), MaKHTN ? Number(MaKHTN) : null, MaKH ? Number(MaKH) : null, assignedMaNV);

  const created = db.prepare('SELECT * FROM LICH_HEN WHERE MaLichHen = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({ appointment: created });
});

// FR-35: Sửa / cập nhật trạng thái lịch hẹn (SapToi, HoanThanh, Huy)
router.put('/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM LICH_HEN WHERE MaLichHen = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
  assertAccess(req.user, existing.MaNV);

  const { ThoiGianHen, NoiDung, TrangThai } = req.body || {};
  if (TrangThai && !['SapToi', 'HoanThanh', 'Huy'].includes(TrangThai)) {
    return res.status(400).json({ error: 'Trạng thái lịch hẹn không hợp lệ.' });
  }

  const nextTime = ThoiGianHen ? String(ThoiGianHen).replace('T', ' ').slice(0, 19) : existing.ThoiGianHen;
  db.prepare(`
    UPDATE LICH_HEN
    SET ThoiGianHen = ?, NoiDung = ?, TrangThai = ?
    WHERE MaLichHen = ?
  `).run(nextTime, NoiDung !== undefined ? String(NoiDung).trim() : existing.NoiDung, TrangThai || existing.TrangThai, id);

  const updated = db.prepare('SELECT * FROM LICH_HEN WHERE MaLichHen = ?').get(id);
  return res.json({ appointment: updated });
});

module.exports = router;
