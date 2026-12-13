const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { isManager, assertAccess } = require('../middleware/rbac');
const { closeDealAndIssueContract } = require('../services/closeDealService');

const router = express.Router();
router.use(authenticate);

const VALID_STAGES = [
  'KhaoSatNhuCau',
  'TrinhBayMinhHoa',
  'NopHoSoYCBH',
  'ThamDinh',
  'ChotThanhCong',
  'ThatBai',
];

// FR-21: Danh sách cơ hội (Kanban & Bảng)
router.get('/', (req, res) => {
  const db = getDb();
  const { search = '', giaiDoan, ketQua, maNV } = req.query;

  const conds = [];
  const params = [];

  if (!isManager(req.user)) {
    conds.push('ch.MaNV = ?');
    params.push(req.user.MaNV);
  } else if (maNV) {
    conds.push('ch.MaNV = ?');
    params.push(Number(maNV));
  }

  if (giaiDoan) {
    conds.push('ch.GiaiDoanTuVan = ?');
    params.push(giaiDoan);
  }
  if (ketQua) {
    conds.push('ch.KetQua = ?');
    params.push(ketQua);
  }
  if (search.trim()) {
    conds.push('(COALESCE(kh.HoTen, l.HoTen) LIKE ? OR sp.TenSP LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const data = db
    .prepare(`
      SELECT ch.*,
             COALESCE(kh.HoTen, l.HoTen) AS TenKhach,
             COALESCE(kh.SoDienThoai, l.SoDienThoai) AS SoDienThoai,
             CASE WHEN ch.MaKH IS NOT NULL AND ch.MaKHTN IS NULL THEN 'Upsell'
                  WHEN ch.MaKH IS NOT NULL THEN 'KhachHang'
                  ELSE 'Lead' END AS LoaiDoiTuong,
             sp.TenSP, sp.LoaiSP, sp.ThoiHan AS SpThoiHan,
             nv.HoTen AS TenNV,
             hd.MaHD
      FROM CO_HOI_BAN_HANG ch
      LEFT JOIN KHACH_HANG kh ON kh.MaKH = ch.MaKH
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaKHTN = ch.MaKHTN
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ch.MaSP
      JOIN NHAN_VIEN nv ON nv.MaNV = ch.MaNV
      LEFT JOIN HOP_DONG_BAO_HIEM hd ON hd.MaCoHoi = ch.MaCoHoi
      ${where}
      ORDER BY ch.NgayTao DESC, ch.MaCoHoi DESC
    `)
    .all(...params);

  return res.json({ data });
});

// FR-20, FR-23, DR-03, DR-06: Tạo cơ hội bán hàng mới
router.post('/', (req, res) => {
  const { MaKHTN, MaKH, MaSP, PhiDuKien, NgayDuKienHoanTat, GiaiDoanTuVan, MaNV } = req.body || {};

  if (!MaKHTN && !MaKH) {
    return res.status(400).json({ error: 'Cơ hội phải gắn với ít nhất một Lead (MaKHTN) hoặc Khách hàng (MaKH).' });
  }
  if (!MaSP || !(Number(PhiDuKien) > 0)) {
    return res.status(400).json({ error: 'Vui lòng chọn sản phẩm và nhập phí dự kiến lớn hơn 0.' });
  }

  const stage = GiaiDoanTuVan && ['KhaoSatNhuCau', 'TrinhBayMinhHoa', 'NopHoSoYCBH', 'ThamDinh'].includes(GiaiDoanTuVan)
    ? GiaiDoanTuVan
    : 'KhaoSatNhuCau';

  const db = getDb();
  let assignedMaNV = req.user.MaNV;
  if (isManager(req.user) && MaNV) {
    assignedMaNV = Number(MaNV);
  }

  // Kiểm tra quyền sở hữu đối tượng gắn kết nếu là Tư vấn viên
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

  const result = db
    .prepare(`
      INSERT INTO CO_HOI_BAN_HANG
        (GiaiDoanTuVan, PhiDuKien, NgayDuKienHoanTat, KetQua, MaKHTN, MaKH, MaSP, MaNV)
      VALUES (?, ?, ?, 'DangXuLy', ?, ?, ?, ?)
    `)
    .run(
      stage,
      Number(PhiDuKien),
      NgayDuKienHoanTat || null,
      MaKHTN ? Number(MaKHTN) : null,
      MaKH ? Number(MaKH) : null,
      Number(MaSP),
      assignedMaNV
    );

  const created = db.prepare('SELECT * FROM CO_HOI_BAN_HANG WHERE MaCoHoi = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({ deal: created });
});

// FR-22, FR-24, DR-05, AC-06: Chuyển giai đoạn trên Kanban / Bảng
router.patch('/:id/stage', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { GiaiDoanTuVan, LyDoThatBai, PhiDuKien, NgayDuKienHoanTat } = req.body || {};

  if (!VALID_STAGES.includes(GiaiDoanTuVan)) {
    return res.status(400).json({ error: 'Giai đoạn tư vấn không hợp lệ.' });
  }

  const deal = db.prepare('SELECT * FROM CO_HOI_BAN_HANG WHERE MaCoHoi = ?').get(id);
  if (!deal) return res.status(404).json({ error: 'Không tìm thấy cơ hội.' });
  assertAccess(req.user, deal.MaNV);

  if (deal.KetQua === 'ThanhCong') {
    return res.status(409).json({ error: 'Cơ hội đã chốt thành công và phát hành hợp đồng, không thể đổi giai đoạn.' });
  }

  // Nếu muốn chốt thành công, yêu cầu dùng luồng 2 (/close)
  if (GiaiDoanTuVan === 'ChotThanhCong') {
    return res.status(400).json({
      error: 'Vui lòng sử dụng thao tác "Chốt thành công / Phát hành hợp đồng" để hoàn tất luồng giao dịch.',
      requireCloseFlow: true,
    });
  }

  // AC-06 & DR-05: Bắt buộc nhập LyDoThatBai khi chuyển sang ThatBai
  if (GiaiDoanTuVan === 'ThatBai') {
    if (!LyDoThatBai || !String(LyDoThatBai).trim()) {
      return res.status(400).json({ error: 'Bắt buộc nhập Lý do thất bại (LyDoThatBai) khi chuyển cơ hội sang Thất bại.' });
    }
  }

  const nextKetQua = GiaiDoanTuVan === 'ThatBai' ? 'ThatBai' : 'DangXuLy';
  const nextPhi = PhiDuKien !== undefined ? Number(PhiDuKien) : deal.PhiDuKien;
  if (!(nextPhi > 0)) {
    return res.status(400).json({ error: 'Phí dự kiến phải lớn hơn 0.' });
  }

  db.prepare(`
    UPDATE CO_HOI_BAN_HANG
    SET GiaiDoanTuVan = ?, KetQua = ?, LyDoThatBai = ?, PhiDuKien = ?, NgayDuKienHoanTat = ?
    WHERE MaCoHoi = ?
  `).run(
    GiaiDoanTuVan,
    nextKetQua,
    GiaiDoanTuVan === 'ThatBai' ? String(LyDoThatBai).trim() : null,
    nextPhi,
    NgayDuKienHoanTat !== undefined ? NgayDuKienHoanTat : deal.NgayDuKienHoanTat,
    id
  );

  // FR-22: Ghi lịch sử chuyển giai đoạn vào LICH_SU_TUONG_TAC
  db.prepare(`
    INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, MaNV)
    VALUES ('GoiDien', ?, ?, ?, ?, ?, ?)
  `).run(
    `Cập nhật giai đoạn cơ hội #${id}: ${deal.GiaiDoanTuVan} → ${GiaiDoanTuVan}.`,
    GiaiDoanTuVan === 'ThatBai' ? `Thất bại: ${String(LyDoThatBai).trim()}` : 'Đang xử lý',
    deal.MaKHTN || null,
    deal.MaKH || null,
    deal.MaSP,
    req.user.MaNV
  );

  const updated = db.prepare('SELECT * FROM CO_HOI_BAN_HANG WHERE MaCoHoi = ?').get(id);
  return res.json({ deal: updated });
});

// FR-25, Luồng 2 (AC-02, AC-03, AC-04, AC-05): Chốt cơ hội & phát hành hợp đồng (ACID)
router.post('/:id/close', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { NgayHieuLuc, TanSuatDongPhi, PhiDinhKy, ThoiHan } = req.body || {};

  const result = closeDealAndIssueContract(db, id, req.user, {
    ngayHieuLuc: NgayHieuLuc || new Date().toISOString().slice(0, 10),
    tanSuatDongPhi: TanSuatDongPhi || 'Nam',
    phiDinhKy: PhiDinhKy ? Number(PhiDinhKy) : undefined,
    thoiHan: ThoiHan ? Number(ThoiHan) : undefined,
  });

  return res.status(result.alreadyClosed ? 200 : 201).json(result);
});

module.exports = router;
