const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, assertAccess } = require('../middleware/rbac');
const { enrichContractAlert } = require('../services/contractService');

const router = express.Router();
router.use(authenticate);

// FR-15: Danh sách khách hàng có tìm kiếm, phân trang, lọc
router.get('/', (req, res) => {
  const db = getDb();
  const { search = '', trangThai, maNV, page = 1, limit = 15 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));
  const offset = (pageNum - 1) * limitNum;

  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('kh.MaNV = ?');
    params.push(req.user.MaNV);
  } else if (maNV) {
    conds.push('kh.MaNV = ?');
    params.push(Number(maNV));
  }

  if (search.trim()) {
    conds.push('(kh.HoTen LIKE ? OR kh.SoDienThoai LIKE ? OR kh.Email LIKE ? OR kh.DiaChi LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (trangThai) {
    conds.push('kh.TrangThai = ?');
    params.push(trangThai);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM KHACH_HANG kh ${where}`).get(...params).cnt;

  const data = db
    .prepare(`
      SELECT kh.*, nv.HoTen AS TenNV,
             (SELECT COUNT(*) FROM HOP_DONG_BAO_HIEM hd WHERE hd.MaKH = kh.MaKH AND hd.TrangThai != 'DaHuy') AS SoHopDong,
             (SELECT COALESCE(SUM(hd.PhiDinhKy), 0) FROM HOP_DONG_BAO_HIEM hd WHERE hd.MaKH = kh.MaKH AND hd.TrangThai != 'DaHuy') AS TongPhi
      FROM KHACH_HANG kh
      JOIN NHAN_VIEN nv ON nv.MaNV = kh.MaNV
      ${where}
      ORDER BY kh.NgayTao DESC, kh.MaKH DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, limitNum, offset);

  return res.json({
    data,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  });
});

// FR-17, FR-18: Trang hồ sơ 360° khách hàng
router.get('/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const customer = db
    .prepare(`
      SELECT kh.*, nv.HoTen AS TenNV,
             l.NguonTiepCan AS LeadNguonTiepCan, l.NhuCauBH AS LeadNhuCauBH,
             l.NgayTao AS LeadNgayTao, cd.TenCD AS LeadTenCD
      FROM KHACH_HANG kh
      JOIN NHAN_VIEN nv ON nv.MaNV = kh.MaNV
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaKHTN = kh.MaKHTN
      LEFT JOIN CHIEN_DICH_TIEP_THI cd ON cd.MaCD = l.MaCD
      WHERE kh.MaKH = ?
    `)
    .get(id);

  if (!customer) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
  assertAccess(req.user, customer.MaNV);

  const contracts = db
    .prepare(`
      SELECT hd.*, sp.TenSP, sp.LoaiSP
      FROM HOP_DONG_BAO_HIEM hd
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      WHERE hd.MaKH = ?
      ORDER BY hd.NgayHieuLuc DESC
    `)
    .all(id)
    .map((c) => enrichContractAlert(c));

  const interactions = db
    .prepare(`
      SELECT ls.*, nv.HoTen AS TenNV, sp.TenSP
      FROM LICH_SU_TUONG_TAC ls
      JOIN NHAN_VIEN nv ON nv.MaNV = ls.MaNV
      LEFT JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ls.MaSP
      WHERE ls.MaKH = ? OR (? IS NOT NULL AND ls.MaKHTN = ?)
      ORDER BY ls.ThoiGian DESC, ls.MaLSTT DESC
    `)
    .all(id, customer.MaKHTN, customer.MaKHTN);

  const tickets = db
    .prepare(`
      SELECT yc.*, nv.HoTen AS TenNV, sp.TenSP
      FROM YEU_CAU_HO_TRO yc
      JOIN NHAN_VIEN nv ON nv.MaNV = yc.MaNV
      JOIN HOP_DONG_BAO_HIEM hd ON hd.MaHD = yc.MaHD
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      WHERE yc.MaKH = ?
      ORDER BY yc.NgayTiepNhan DESC
    `)
    .all(id);

  const appointments = db
    .prepare(`
      SELECT lh.*, nv.HoTen AS TenNV
      FROM LICH_HEN lh
      JOIN NHAN_VIEN nv ON nv.MaNV = lh.MaNV
      WHERE lh.MaKH = ?
      ORDER BY lh.ThoiGianHen DESC
    `)
    .all(id);

  const deals = db
    .prepare(`
      SELECT ch.*, sp.TenSP
      FROM CO_HOI_BAN_HANG ch
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ch.MaSP
      WHERE ch.MaKH = ?
      ORDER BY ch.NgayTao DESC
    `)
    .all(id);

  return res.json({ customer, contracts, interactions, tickets, appointments, deals });
});

// FR-16, FR-19: Cập nhật hồ sơ khách hàng & đánh dấu TiemNangTaiTuc
router.put('/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM KHACH_HANG WHERE MaKH = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
  assertAccess(req.user, existing.MaNV);

  const { HoTen, NgaySinh, SoDienThoai, Email, DiaChi, TrangThai, MaNV } = req.body || {};
  const nextMaNV = isManager(req.user) && MaNV ? Number(MaNV) : existing.MaNV;

  db.prepare(`
    UPDATE KHACH_HANG
    SET HoTen = ?, NgaySinh = ?, SoDienThoai = ?, Email = ?, DiaChi = ?, TrangThai = ?, MaNV = ?
    WHERE MaKH = ?
  `).run(
    HoTen !== undefined ? HoTen.trim() : existing.HoTen,
    NgaySinh !== undefined ? (NgaySinh || null) : existing.NgaySinh,
    SoDienThoai !== undefined ? (SoDienThoai ? SoDienThoai.trim() : null) : existing.SoDienThoai,
    Email !== undefined ? (Email ? Email.trim() : null) : existing.Email,
    DiaChi !== undefined ? (DiaChi ? DiaChi.trim() : null) : existing.DiaChi,
    TrangThai || existing.TrangThai,
    nextMaNV,
    id
  );

  const updated = db.prepare('SELECT * FROM KHACH_HANG WHERE MaKH = ?').get(id);
  return res.json({ customer: updated });
});

module.exports = router;
