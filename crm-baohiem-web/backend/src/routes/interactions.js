const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, assertAccess } = require('../middleware/rbac');

const router = express.Router();
router.use(authenticate);

// FR-34: Danh sách tương tác
router.get('/', (req, res) => {
  const db = getDb();
  const { maKHTN, maKH } = req.query;
  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('ls.MaNV = ?');
    params.push(req.user.MaNV);
  }
  if (maKHTN) {
    conds.push('ls.MaKHTN = ?');
    params.push(Number(maKHTN));
  }
  if (maKH) {
    conds.push('ls.MaKH = ?');
    params.push(Number(maKH));
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const data = db
    .prepare(`
      SELECT ls.*, nv.HoTen AS TenNV, sp.TenSP,
             COALESCE(kh.HoTen, l.HoTen) AS TenDoiTuong
      FROM LICH_SU_TUONG_TAC ls
      JOIN NHAN_VIEN nv ON nv.MaNV = ls.MaNV
      LEFT JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ls.MaSP
      LEFT JOIN KHACH_HANG kh ON kh.MaKH = ls.MaKH
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaKHTN = ls.MaKHTN
      ${where}
      ORDER BY ls.ThoiGian DESC, ls.MaLSTT DESC
      LIMIT 100
    `)
    .all(...params);

  return res.json({ data });
});

// FR-33: Ghi nhận tương tác mới (GoiDien, GapTrucTiep, Zalo, Email)
router.post('/', (req, res) => {
  const { HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, ThoiGian } = req.body || {};

  if (!['GoiDien', 'GapTrucTiep', 'Zalo', 'Email'].includes(HinhThucLienHe)) {
    return res.status(400).json({ error: 'Hình thức liên hệ không hợp lệ.' });
  }
  if (!MaKHTN && !MaKH) {
    return res.status(400).json({ error: 'Tương tác phải gắn với ít nhất một Lead hoặc Khách hàng.' });
  }
  if (!NoiDung || !String(NoiDung).trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập nội dung tương tác.' });
  }

  const db = getDb();
  if (MaKHTN) {
    const lead = db.prepare('SELECT MaNV, TrangThai FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(Number(MaKHTN));
    if (!lead) return res.status(404).json({ error: 'Không tìm thấy Lead.' });
    assertAccess(req.user, lead.MaNV);
    if (lead.TrangThai === 'Moi') {
      db.prepare("UPDATE KHACH_HANG_TIEM_NANG SET TrangThai = 'DangTuVan' WHERE MaKHTN = ?").run(Number(MaKHTN));
    }
  }
  if (MaKH) {
    const kh = db.prepare('SELECT MaNV FROM KHACH_HANG WHERE MaKH = ?').get(Number(MaKH));
    if (!kh) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
    assertAccess(req.user, kh.MaNV);
  }

  const sql = ThoiGian
    ? `INSERT INTO LICH_SU_TUONG_TAC (ThoiGian, HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, MaNV)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    : `INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, MaNV)
       VALUES (?, ?, ?, ?, ?, ?, ?)`;

  const params = ThoiGian
    ? [
        ThoiGian,
        HinhThucLienHe,
        String(NoiDung).trim(),
        KetQua ? String(KetQua).trim() : null,
        MaKHTN ? Number(MaKHTN) : null,
        MaKH ? Number(MaKH) : null,
        MaSP ? Number(MaSP) : null,
        req.user.MaNV,
      ]
    : [
        HinhThucLienHe,
        String(NoiDung).trim(),
        KetQua ? String(KetQua).trim() : null,
        MaKHTN ? Number(MaKHTN) : null,
        MaKH ? Number(MaKH) : null,
        MaSP ? Number(MaSP) : null,
        req.user.MaNV,
      ];

  const result = db.prepare(sql).run(...params);
  const created = db
    .prepare(`
      SELECT ls.*, nv.HoTen AS TenNV, sp.TenSP
      FROM LICH_SU_TUONG_TAC ls
      JOIN NHAN_VIEN nv ON nv.MaNV = ls.MaNV
      LEFT JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ls.MaSP
      WHERE ls.MaLSTT = ?
    `)
    .get(Number(result.lastInsertRowid));

  return res.status(201).json({ interaction: created });
});

module.exports = router;
