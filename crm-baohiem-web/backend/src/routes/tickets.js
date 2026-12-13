const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, assertAccess } = require('../middleware/rbac');

const router = express.Router();
router.use(authenticate);

// FR-38: Danh sách Ticket hỗ trợ
router.get('/', (req, res) => {
  const db = getDb();
  const { trangThai, search = '', maKH } = req.query;
  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('yc.MaNV = ?');
    params.push(req.user.MaNV);
  }
  if (trangThai) {
    conds.push('yc.TrangThai = ?');
    params.push(trangThai);
  }
  if (maKH) {
    conds.push('yc.MaKH = ?');
    params.push(Number(maKH));
  }
  if (search.trim()) {
    conds.push('(yc.NoiDung LIKE ? OR kh.HoTen LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const data = db
    .prepare(`
      SELECT yc.*, kh.HoTen AS TenKH, kh.SoDienThoai,
             sp.TenSP, nv.HoTen AS TenNV
      FROM YEU_CAU_HO_TRO yc
      JOIN KHACH_HANG kh ON kh.MaKH = yc.MaKH
      JOIN HOP_DONG_BAO_HIEM hd ON hd.MaHD = yc.MaHD
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      JOIN NHAN_VIEN nv ON nv.MaNV = yc.MaNV
      ${where}
      ORDER BY yc.NgayTiepNhan DESC, yc.MaYCHT DESC
    `)
    .all(...params);

  return res.json({ data });
});

// FR-37, AC-10: Tạo Ticket gắn với khách hàng và hợp đồng cụ thể
router.post('/', (req, res) => {
  const { MaKH, MaHD, NoiDung } = req.body || {};
  if (!MaKH || !MaHD || !NoiDung || !String(NoiDung).trim()) {
    return res.status(400).json({ error: 'Vui lòng chọn khách hàng, hợp đồng và nhập nội dung yêu cầu hỗ trợ.' });
  }

  const db = getDb();
  const hd = db
    .prepare(`
      SELECT hd.*, kh.MaNV
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      WHERE hd.MaHD = ? AND hd.MaKH = ?
    `)
    .get(Number(MaHD), Number(MaKH));

  if (!hd) {
    return res.status(404).json({ error: 'Không tìm thấy hợp đồng thuộc khách hàng đã chọn.' });
  }
  assertAccess(req.user, hd.MaNV);

  const result = db
    .prepare(`
      INSERT INTO YEU_CAU_HO_TRO (NoiDung, TrangThai, MaKH, MaHD, MaNV)
      VALUES (?, 'TiepNhan', ?, ?, ?)
    `)
    .run(String(NoiDung).trim(), Number(MaKH), Number(MaHD), hd.MaNV);

  const maYCHT = Number(result.lastInsertRowid);

  // Luồng 3: ghi nhật ký vào LICH_SU_TUONG_TAC
  db.prepare(`
    INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKH, MaSP, MaNV)
    VALUES ('GoiDien', ?, 'Đã tiếp nhận yêu cầu hỗ trợ.', ?, ?, ?)
  `).run(
    `Tiếp nhận Ticket #TK-${String(maYCHT).padStart(4, '0')} (HĐ #HD-${String(MaHD).padStart(4, '0')}): ${String(NoiDung).trim()}`,
    Number(MaKH),
    hd.MaSP,
    req.user.MaNV
  );

  const created = db.prepare('SELECT * FROM YEU_CAU_HO_TRO WHERE MaYCHT = ?').get(maYCHT);
  return res.status(201).json({ ticket: created });
});

// FR-38: Cập nhật tiến độ Ticket (TiepNhan -> DangXuLy -> DaGiaiQuyet)
router.patch('/:id/status', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { TrangThai, ghiChu } = req.body || {};

  if (!['TiepNhan', 'DangXuLy', 'DaGiaiQuyet'].includes(TrangThai)) {
    return res.status(400).json({ error: 'Trạng thái Ticket không hợp lệ.' });
  }

  const existing = db
    .prepare(`
      SELECT yc.*, hd.MaSP
      FROM YEU_CAU_HO_TRO yc
      JOIN HOP_DONG_BAO_HIEM hd ON hd.MaHD = yc.MaHD
      WHERE yc.MaYCHT = ?
    `)
    .get(id);

  if (!existing) return res.status(404).json({ error: 'Không tìm thấy yêu cầu hỗ trợ.' });
  assertAccess(req.user, existing.MaNV);

  db.prepare('UPDATE YEU_CAU_HO_TRO SET TrangThai = ? WHERE MaYCHT = ?').run(TrangThai, id);

  // Luồng 3: mọi cập nhật quan trọng được ghi vào lịch sử tương tác
  db.prepare(`
    INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKH, MaSP, MaNV)
    VALUES ('GoiDien', ?, ?, ?, ?, ?)
  `).run(
    `Cập nhật tiến độ Ticket #TK-${String(id).padStart(4, '0')}: ${existing.TrangThai} → ${TrangThai}. ${ghiChu || ''}`.trim(),
    TrangThai === 'DaGiaiQuyet' ? 'Đã giải quyết hoàn tất.' : 'Đang xử lý.',
    existing.MaKH,
    existing.MaSP,
    req.user.MaNV
  );

  const updated = db.prepare('SELECT * FROM YEU_CAU_HO_TRO WHERE MaYCHT = ?').get(id);
  return res.json({ ticket: updated });
});

module.exports = router;
