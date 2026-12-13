const express = require('express');
const { getDb, runTransaction } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, requireRoles, assertAccess } = require('../middleware/rbac');
const {
  enrichContractAlert,
  syncOverdueContracts,
  recordFeePayment,
  DEFAULT_RED_DAYS,
  DEFAULT_YELLOW_DAYS,
} = require('../services/contractService');

const router = express.Router();
router.use(authenticate);

// FR-27, FR-29, UI-R4, AC-09: Danh sách hợp đồng kèm cảnh báo màu sắc
router.get('/', (req, res) => {
  const db = getDb();
  const {
    search = '',
    trangThai,
    maSP,
    maKH,
    alertColor,
    redDays = DEFAULT_RED_DAYS,
    yellowDays = DEFAULT_YELLOW_DAYS,
    page = 1,
    limit = 20,
  } = req.query;

  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('kh.MaNV = ?');
    params.push(req.user.MaNV);
  }
  if (trangThai) {
    conds.push('hd.TrangThai = ?');
    params.push(trangThai);
  }
  if (maSP) {
    conds.push('hd.MaSP = ?');
    params.push(Number(maSP));
  }
  if (maKH) {
    conds.push('hd.MaKH = ?');
    params.push(Number(maKH));
  }
  if (search.trim()) {
    conds.push('(kh.HoTen LIKE ? OR sp.TenSP LIKE ? OR CAST(hd.MaHD AS TEXT) LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const allRows = db
    .prepare(`
      SELECT hd.*, kh.HoTen AS TenKH, kh.SoDienThoai, kh.MaNV,
             sp.TenSP, sp.LoaiSP, nv.HoTen AS TenNV
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      JOIN NHAN_VIEN nv ON nv.MaNV = kh.MaNV
      ${where}
      ORDER BY hd.KyDongPhiTiepTheo ASC
    `)
    .all(...params)
    .map((r) => enrichContractAlert(r, Number(redDays), Number(yellowDays)));

  const filtered = alertColor ? allRows.filter((r) => r.CanhBaoMau === alertColor) : allRows;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const start = (pageNum - 1) * limitNum;
  const paged = filtered.slice(start, start + limitNum);

  return res.json({
    data: paged,
    thresholds: { redDays: Number(redDays), yellowDays: Number(yellowDays) },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limitNum) || 1,
    },
  });
});

// FR-28: Chi tiết hợp đồng
router.get('/:id', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT hd.*, kh.HoTen AS TenKH, kh.SoDienThoai, kh.Email, kh.MaNV,
             sp.TenSP, sp.LoaiSP, sp.QuyenLoiChinh, nv.HoTen AS TenNV
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      JOIN NHAN_VIEN nv ON nv.MaNV = kh.MaNV
      WHERE hd.MaHD = ?
    `)
    .get(Number(req.params.id));

  if (!row) return res.status(404).json({ error: 'Không tìm thấy hợp đồng.' });
  assertAccess(req.user, row.MaNV);

  return res.json({ contract: enrichContractAlert(row) });
});

// FR-30: Ghi nhận đã đóng phí
router.post('/:id/pay', (req, res) => {
  const { ghiChu } = req.body || {};
  const updated = recordFeePayment(getDb(), Number(req.params.id), req.user, ghiChu || '');
  return res.json({
    message: 'Đã ghi nhận đóng phí và cập nhật kỳ đóng phí tiếp theo.',
    contract: enrichContractAlert(updated),
  });
});

// FR-31: Chạy đồng bộ trạng thái quá hạn (ChoDongPhi / MatHieuLuc)
router.post('/sync-overdue', requireRoles('Admin', 'QuanLy'), (_req, res) => {
  const result = syncOverdueContracts(getDb());
  return res.json({
    message: `Đã đồng bộ trạng thái hợp đồng: ${result.movedToChoDongPhi} chuyển Chờ đóng phí, ${result.movedToMatHieuLuc} chuyển Mất hiệu lực.`,
    ...result,
  });
});

// FR-32: Hủy hợp đồng kèm lý do và ghi nhật ký (Admin)
router.post('/:id/cancel', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const { lyDo } = req.body || {};
  if (!lyDo || !String(lyDo).trim()) {
    return res.status(400).json({ error: 'Bắt buộc nhập lý do hủy hợp đồng.' });
  }

  const id = Number(req.params.id);
  const updated = runTransaction(getDb(), (tx) => {
    const hd = tx.prepare('SELECT * FROM HOP_DONG_BAO_HIEM WHERE MaHD = ?').get(id);
    if (!hd) {
      const err = new Error('Không tìm thấy hợp đồng.');
      err.status = 404;
      throw err;
    }
    if (hd.TrangThai === 'DaHuy') {
      const err = new Error('Hợp đồng này đã được hủy trước đó.');
      err.status = 409;
      throw err;
    }

    tx.prepare("UPDATE HOP_DONG_BAO_HIEM SET TrangThai = 'DaHuy' WHERE MaHD = ?").run(id);
    tx.prepare(`
      INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKH, MaSP, MaNV)
      VALUES ('GapTrucTiep', ?, ?, ?, ?, ?)
    `).run(
      `Hủy hợp đồng #HD-${String(id).padStart(4, '0')}. Lý do: ${String(lyDo).trim()}`,
      'Đã chuyển trạng thái hợp đồng sang Đã hủy.',
      hd.MaKH,
      hd.MaSP,
      req.user.MaNV
    );

    return tx.prepare('SELECT * FROM HOP_DONG_BAO_HIEM WHERE MaHD = ?').get(id);
  });

  return res.json({ message: 'Đã hủy hợp đồng thành công.', contract: enrichContractAlert(updated) });
});

module.exports = router;
