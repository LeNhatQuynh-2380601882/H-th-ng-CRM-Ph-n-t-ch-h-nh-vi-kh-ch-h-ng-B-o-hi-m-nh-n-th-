const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, requireRoles, assertAccess } = require('../middleware/rbac');

const router = express.Router();

const PHONE_RE = /^(0|\+84)[0-9]{8,10}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NEED_TO_PRODUCT_TYPE = {
  TichLuy: 'Tích lũy',
  GiaoDuc: 'Giáo dục',
  HuuTri: 'Hưu trí',
  YTe: 'Y tế',
};

function pickRoundRobinAgent(db) {
  const agent = db
    .prepare(`
      SELECT nv.MaNV, COUNT(l.MaKHTN) AS leadCount
      FROM NHAN_VIEN nv
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaNV = nv.MaNV AND l.TrangThai IN ('Moi', 'DangTuVan')
      WHERE nv.VaiTro = 'TuVanVien' AND nv.TrangThai = 'HoatDong'
      GROUP BY nv.MaNV
      ORDER BY leadCount ASC, nv.MaNV ASC
      LIMIT 1
    `)
    .get();
  if (agent) return agent.MaNV;
  const fallback = db.prepare("SELECT MaNV FROM NHAN_VIEN WHERE TrangThai = 'HoatDong' LIMIT 1").get();
  return fallback?.MaNV;
}

function findDuplicateLeads(db, phone, email, excludeId = null) {
  const conds = [];
  const params = [];
  if (phone && phone.trim()) {
    conds.push('l.SoDienThoai = ?');
    params.push(phone.trim());
  }
  if (email && email.trim()) {
    conds.push('lower(l.Email) = lower(?)');
    params.push(email.trim());
  }
  if (!conds.length) return [];

  let sql = `
    SELECT l.MaKHTN, l.HoTen, l.SoDienThoai, l.Email, l.TrangThai, nv.HoTen AS TenNV
    FROM KHACH_HANG_TIEM_NANG l
    JOIN NHAN_VIEN nv ON nv.MaNV = l.MaNV
    WHERE (${conds.join(' OR ')}) AND l.TrangThai IN ('Moi', 'DangTuVan')
  `;
  if (excludeId) {
    sql += ' AND l.MaKHTN != ?';
    params.push(excludeId);
  }
  return db.prepare(sql).all(...params);
}

// Public Lead Capture Form (Luồng 1, mục 8.1: form web công khai không cần đăng nhập)
router.post('/public', (req, res) => {
  const { HoTen, SoDienThoai, Email, NhuCauBH, MaCD, NguonTiepCan } = req.body || {};
  if (!HoTen || !NhuCauBH) {
    return res.status(400).json({ error: 'Vui lòng nhập họ tên và nhu cầu bảo hiểm.' });
  }
  if (!SoDienThoai && !Email) {
    return res.status(400).json({ error: 'Vui lòng cung cấp ít nhất số điện thoại hoặc email.' });
  }
  if (SoDienThoai && !PHONE_RE.test(SoDienThoai.trim())) {
    return res.status(400).json({ error: 'Số điện thoại không đúng định dạng Việt Nam.' });
  }
  if (Email && !EMAIL_RE.test(Email.trim())) {
    return res.status(400).json({ error: 'Địa chỉ email không đúng định dạng.' });
  }

  const db = getDb();
  const duplicates = findDuplicateLeads(db, SoDienThoai, Email);
  if (duplicates.length > 0) {
    return res.status(409).json({
      error: 'Thông tin liên hệ của bạn đã được ghi nhận trước đó. Tư vấn viên sẽ sớm liên hệ lại.',
      duplicates,
    });
  }

  const assignedMaNV = pickRoundRobinAgent(db);
  const result = db
    .prepare(`
      INSERT INTO KHACH_HANG_TIEM_NANG
        (HoTen, SoDienThoai, Email, NguonTiepCan, NhuCauBH, MucDoQuanTam, TrangThai, MaNV, MaCD)
      VALUES (?, ?, ?, ?, ?, 'Am', 'Moi', ?, ?)
    `)
    .run(
      HoTen.trim(),
      SoDienThoai ? SoDienThoai.trim() : null,
      Email ? Email.trim() : null,
      NguonTiepCan || 'Form Website',
      NhuCauBH,
      assignedMaNV,
      MaCD ? Number(MaCD) : null
    );

  const created = db.prepare('SELECT * FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({
    message: 'Đăng ký tư vấn thành công! Tư vấn viên sẽ liên hệ với bạn sớm nhất.',
    lead: created,
  });
});

// Public active campaigns list for public form dropdown
router.get('/public/campaigns', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT MaCD, TenCD, KenhTiepCan FROM CHIEN_DICH_TIEP_THI WHERE TrangThai = 'DangChay' ORDER BY MaCD DESC")
    .all();
  return res.json({ data: rows });
});

// All routes below require authentication
router.use(authenticate);

// FR-12: Kiểm tra trùng SĐT / Email trước khi lưu
router.get('/check-duplicate', (req, res) => {
  const { phone, email, excludeId } = req.query;
  const duplicates = findDuplicateLeads(getDb(), phone, email, excludeId ? Number(excludeId) : null);
  return res.json({ isDuplicate: duplicates.length > 0, duplicates });
});

// FR-10: Danh sách Lead có tìm kiếm, phân trang server-side, lọc
router.get('/', (req, res) => {
  const db = getDb();
  const { search = '', mucDo, trangThai, maNV, maCD, nhuCau, page = 1, limit = 15 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));
  const offset = (pageNum - 1) * limitNum;

  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('l.MaNV = ?');
    params.push(req.user.MaNV);
  } else if (maNV) {
    conds.push('l.MaNV = ?');
    params.push(Number(maNV));
  }

  if (search.trim()) {
    conds.push('(l.HoTen LIKE ? OR l.SoDienThoai LIKE ? OR l.Email LIKE ? OR l.NguonTiepCan LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (mucDo) {
    conds.push('l.MucDoQuanTam = ?');
    params.push(mucDo);
  }
  if (trangThai) {
    conds.push('l.TrangThai = ?');
    params.push(trangThai);
  }
  if (maCD) {
    conds.push('l.MaCD = ?');
    params.push(Number(maCD));
  }
  if (nhuCau) {
    conds.push('l.NhuCauBH = ?');
    params.push(nhuCau);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM KHACH_HANG_TIEM_NANG l ${where}`).get(...params).cnt;

  const data = db
    .prepare(`
      SELECT l.*, nv.HoTen AS TenNV, cd.TenCD
      FROM KHACH_HANG_TIEM_NANG l
      JOIN NHAN_VIEN nv ON nv.MaNV = l.MaNV
      LEFT JOIN CHIEN_DICH_TIEP_THI cd ON cd.MaCD = l.MaCD
      ${where}
      ORDER BY l.NgayTao DESC, l.MaKHTN DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, limitNum, offset);

  return res.json({
    data,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  });
});

// Chi tiết Lead + gợi ý sản phẩm theo NhuCauBH (FR-26) + timeline tương tác (FR-34)
router.get('/:id', (req, res) => {
  const db = getDb();
  const lead = db
    .prepare(`
      SELECT l.*, nv.HoTen AS TenNV, cd.TenCD
      FROM KHACH_HANG_TIEM_NANG l
      JOIN NHAN_VIEN nv ON nv.MaNV = l.MaNV
      LEFT JOIN CHIEN_DICH_TIEP_THI cd ON cd.MaCD = l.MaCD
      WHERE l.MaKHTN = ?
    `)
    .get(Number(req.params.id));

  if (!lead) return res.status(404).json({ error: 'Không tìm thấy Lead.' });
  assertAccess(req.user, lead.MaNV);

  const loaiSP = NEED_TO_PRODUCT_TYPE[lead.NhuCauBH] || '';
  const recommendedProducts = db
    .prepare("SELECT * FROM SAN_PHAM_BAO_HIEM WHERE TrangThai = 'DangBan' AND LoaiSP = ?")
    .all(loaiSP);

  const interactions = db
    .prepare(`
      SELECT ls.*, nv.HoTen AS TenNV, sp.TenSP
      FROM LICH_SU_TUONG_TAC ls
      JOIN NHAN_VIEN nv ON nv.MaNV = ls.MaNV
      LEFT JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ls.MaSP
      WHERE ls.MaKHTN = ?
      ORDER BY ls.ThoiGian DESC
    `)
    .all(lead.MaKHTN);

  const deals = db
    .prepare(`
      SELECT ch.*, sp.TenSP
      FROM CO_HOI_BAN_HANG ch
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ch.MaSP
      WHERE ch.MaKHTN = ?
      ORDER BY ch.NgayTao DESC
    `)
    .all(lead.MaKHTN);

  return res.json({ lead, recommendedProducts, interactions, deals });
});

// FR-07, FR-08, FR-12, FR-14: Tạo Lead mới
router.post('/', (req, res) => {
  const { HoTen, SoDienThoai, Email, NguonTiepCan, NhuCauBH, MucDoQuanTam, MaNV, MaCD, autoAssign, forceCreate } =
    req.body || {};

  if (!HoTen || !NguonTiepCan || !NhuCauBH) {
    return res.status(400).json({ error: 'Họ tên, nguồn tiếp cận và nhu cầu bảo hiểm là bắt buộc.' });
  }
  if (SoDienThoai && !PHONE_RE.test(SoDienThoai.trim())) {
    return res.status(400).json({ error: 'Số điện thoại không đúng định dạng.' });
  }
  if (Email && !EMAIL_RE.test(Email.trim())) {
    return res.status(400).json({ error: 'Email không đúng định dạng.' });
  }

  const db = getDb();
  const duplicates = findDuplicateLeads(db, SoDienThoai, Email);
  if (duplicates.length > 0 && !forceCreate) {
    return res.status(409).json({
      error: 'Phát hiện Lead trùng số điện thoại hoặc email đang được xử lý.',
      duplicates,
    });
  }

  let assignedMaNV = req.user.MaNV;
  if (isManager(req.user)) {
    if (autoAssign) {
      assignedMaNV = pickRoundRobinAgent(db);
    } else if (MaNV) {
      assignedMaNV = Number(MaNV);
    }
  }

  const result = db
    .prepare(`
      INSERT INTO KHACH_HANG_TIEM_NANG
        (HoTen, SoDienThoai, Email, NguonTiepCan, NhuCauBH, MucDoQuanTam, TrangThai, MaNV, MaCD)
      VALUES (?, ?, ?, ?, ?, ?, 'Moi', ?, ?)
    `)
    .run(
      HoTen.trim(),
      SoDienThoai ? SoDienThoai.trim() : null,
      Email ? Email.trim() : null,
      NguonTiepCan.trim(),
      NhuCauBH,
      MucDoQuanTam || 'Am',
      assignedMaNV,
      MaCD ? Number(MaCD) : null
    );

  const created = db
    .prepare(`
      SELECT l.*, nv.HoTen AS TenNV, cd.TenCD
      FROM KHACH_HANG_TIEM_NANG l
      JOIN NHAN_VIEN nv ON nv.MaNV = l.MaNV
      LEFT JOIN CHIEN_DICH_TIEP_THI cd ON cd.MaCD = l.MaCD
      WHERE l.MaKHTN = ?
    `)
    .get(Number(result.lastInsertRowid));

  return res.status(201).json({ lead: created });
});

// FR-09, FR-11: Cập nhật Lead (mức quan tâm, trạng thái, thông tin)
router.put('/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy Lead.' });
  assertAccess(req.user, existing.MaNV);

  const { HoTen, SoDienThoai, Email, NguonTiepCan, NhuCauBH, MucDoQuanTam, TrangThai, MaNV, MaCD } = req.body || {};

  if (SoDienThoai && !PHONE_RE.test(SoDienThoai.trim())) {
    return res.status(400).json({ error: 'Số điện thoại không đúng định dạng.' });
  }
  if (Email && !EMAIL_RE.test(Email.trim())) {
    return res.status(400).json({ error: 'Email không đúng định dạng.' });
  }

  const nextMaNV = isManager(req.user) && MaNV ? Number(MaNV) : existing.MaNV;

  db.prepare(`
    UPDATE KHACH_HANG_TIEM_NANG
    SET HoTen = ?, SoDienThoai = ?, Email = ?, NguonTiepCan = ?,
        NhuCauBH = ?, MucDoQuanTam = ?, TrangThai = ?, MaNV = ?, MaCD = ?
    WHERE MaKHTN = ?
  `).run(
    HoTen !== undefined ? HoTen.trim() : existing.HoTen,
    SoDienThoai !== undefined ? (SoDienThoai ? SoDienThoai.trim() : null) : existing.SoDienThoai,
    Email !== undefined ? (Email ? Email.trim() : null) : existing.Email,
    NguonTiepCan !== undefined ? NguonTiepCan.trim() : existing.NguonTiepCan,
    NhuCauBH || existing.NhuCauBH,
    MucDoQuanTam || existing.MucDoQuanTam,
    TrangThai || existing.TrangThai,
    nextMaNV,
    MaCD !== undefined ? (MaCD ? Number(MaCD) : null) : existing.MaCD,
    id
  );

  const updated = db
    .prepare(`
      SELECT l.*, nv.HoTen AS TenNV, cd.TenCD
      FROM KHACH_HANG_TIEM_NANG l
      JOIN NHAN_VIEN nv ON nv.MaNV = l.MaNV
      LEFT JOIN CHIEN_DICH_TIEP_THI cd ON cd.MaCD = l.MaCD
      WHERE l.MaKHTN = ?
    `)
    .get(id);
  return res.json({ lead: updated });
});

// FR-13: Admin/Quản lý phân công lại Lead (đơn lẻ và hàng loạt)
router.post('/reassign', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const { leadIds, maNV } = req.body || {};
  if (!Array.isArray(leadIds) || leadIds.length === 0 || !maNV) {
    return res.status(400).json({ error: 'Vui lòng chọn ít nhất một Lead và tư vấn viên nhận phân công.' });
  }

  const db = getDb();
  const agent = db.prepare("SELECT MaNV, HoTen FROM NHAN_VIEN WHERE MaNV = ? AND TrangThai = 'HoatDong'").get(Number(maNV));
  if (!agent) {
    return res.status(404).json({ error: 'Nhân viên được phân công không tồn tại hoặc đã ngừng hoạt động.' });
  }

  const stmt = db.prepare('UPDATE KHACH_HANG_TIEM_NANG SET MaNV = ? WHERE MaKHTN = ?');
  let updatedCount = 0;
  for (const id of leadIds) {
    updatedCount += stmt.run(agent.MaNV, Number(id)).changes;
  }

  return res.json({
    message: `Đã phân công lại ${updatedCount} Lead cho ${agent.HoTen}.`,
    updatedCount,
  });
});

module.exports = router;
