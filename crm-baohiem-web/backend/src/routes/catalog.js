const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb, runTransaction } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { requireRoles } = require('../middleware/rbac');

const router = express.Router();
router.use(authenticate);

// --- Dropdown options (mọi nhân viên đã đăng nhập đều đọc được để chọn khi tạo Lead/Deal) ---
router.get('/options', (_req, res) => {
  const db = getDb();
  const products = db
    .prepare("SELECT MaSP, TenSP, LoaiSP, ThoiHan, TrangThai FROM SAN_PHAM_BAO_HIEM ORDER BY TrangThai ASC, TenSP ASC")
    .all();
  const campaigns = db
    .prepare('SELECT MaCD, TenCD, KenhTiepCan, TrangThai FROM CHIEN_DICH_TIEP_THI ORDER BY MaCD DESC')
    .all();
  const agents = db
    .prepare("SELECT MaNV, HoTen, VaiTro, TrangThai FROM NHAN_VIEN WHERE TrangThai = 'HoatDong' ORDER BY HoTen ASC")
    .all();
  return res.json({ products, campaigns, agents });
});

// ======================== FR-39: SẢN PHẨM BẢO HIỂM ========================
router.get('/products', (_req, res) => {
  const db = getDb();
  const data = db
    .prepare(`
      SELECT sp.*,
             (SELECT COUNT(*) FROM HOP_DONG_BAO_HIEM hd WHERE hd.MaSP = sp.MaSP) AS SoHopDong,
             (SELECT COUNT(*) FROM CO_HOI_BAN_HANG ch WHERE ch.MaSP = sp.MaSP) AS SoCoHoi
      FROM SAN_PHAM_BAO_HIEM sp
      ORDER BY sp.MaSP DESC
    `)
    .all();
  return res.json({ data });
});

router.post('/products', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const { TenSP, LoaiSP, QuyenLoiChinh, ThoiHan, TrangThai } = req.body || {};
  if (!TenSP || !LoaiSP || !(Number(ThoiHan) > 0)) {
    return res.status(400).json({ error: 'Tên sản phẩm, loại sản phẩm và thời hạn (> 0 năm) là bắt buộc.' });
  }
  const db = getDb();
  const result = db
    .prepare(`
      INSERT INTO SAN_PHAM_BAO_HIEM (TenSP, LoaiSP, QuyenLoiChinh, ThoiHan, TrangThai)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(TenSP.trim(), LoaiSP.trim(), QuyenLoiChinh || null, Number(ThoiHan), TrangThai || 'DangBan');

  const product = db.prepare('SELECT * FROM SAN_PHAM_BAO_HIEM WHERE MaSP = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({ product });
});

router.put('/products/:id', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM SAN_PHAM_BAO_HIEM WHERE MaSP = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });

  const { TenSP, LoaiSP, QuyenLoiChinh, ThoiHan, TrangThai } = req.body || {};
  const nextThoiHan = ThoiHan !== undefined ? Number(ThoiHan) : existing.ThoiHan;
  if (!(nextThoiHan > 0)) return res.status(400).json({ error: 'Thời hạn phải là số nguyên dương.' });

  db.prepare(`
    UPDATE SAN_PHAM_BAO_HIEM
    SET TenSP = ?, LoaiSP = ?, QuyenLoiChinh = ?, ThoiHan = ?, TrangThai = ?
    WHERE MaSP = ?
  `).run(
    TenSP !== undefined ? TenSP.trim() : existing.TenSP,
    LoaiSP !== undefined ? LoaiSP.trim() : existing.LoaiSP,
    QuyenLoiChinh !== undefined ? QuyenLoiChinh : existing.QuyenLoiChinh,
    nextThoiHan,
    TrangThai || existing.TrangThai,
    id
  );
  return res.json({ product: db.prepare('SELECT * FROM SAN_PHAM_BAO_HIEM WHERE MaSP = ?').get(id) });
});

// ======================== FR-40: CHIẾN DỊCH TIẾP THỊ ========================
router.get('/campaigns', (_req, res) => {
  const db = getDb();
  const data = db
    .prepare(`
      SELECT cd.*,
             COUNT(DISTINCT l.MaKHTN) AS SoLead,
             COUNT(DISTINCT hd.MaHD) AS SoHopDong,
             COALESCE(SUM(DISTINCT hd.PhiDinhKy), 0) AS DoanhThu
      FROM CHIEN_DICH_TIEP_THI cd
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaCD = cd.MaCD
      LEFT JOIN KHACH_HANG kh ON kh.MaKHTN = l.MaKHTN
      LEFT JOIN HOP_DONG_BAO_HIEM hd ON hd.MaKH = kh.MaKH AND hd.TrangThai != 'DaHuy'
      GROUP BY cd.MaCD
      ORDER BY cd.MaCD DESC
    `)
    .all();
  return res.json({ data });
});

router.post('/campaigns', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const { TenCD, MucTieu, KenhTiepCan, NgayBatDau, NgayKetThuc, TrangThai, KetQua } = req.body || {};
  if (!TenCD || !KenhTiepCan || !NgayBatDau || !NgayKetThuc) {
    return res.status(400).json({ error: 'Tên chiến dịch, kênh tiếp cận, ngày bắt đầu và ngày kết thúc là bắt buộc.' });
  }
  if (NgayKetThuc < NgayBatDau) {
    return res.status(400).json({ error: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu (DR-06).' });
  }
  const db = getDb();
  const result = db
    .prepare(`
      INSERT INTO CHIEN_DICH_TIEP_THI (TenCD, MucTieu, KenhTiepCan, NgayBatDau, NgayKetThuc, TrangThai, KetQua)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(TenCD.trim(), MucTieu || null, KenhTiepCan.trim(), NgayBatDau, NgayKetThuc, TrangThai || 'DangChay', KetQua || null);

  const campaign = db.prepare('SELECT * FROM CHIEN_DICH_TIEP_THI WHERE MaCD = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({ campaign });
});

router.put('/campaigns/:id', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM CHIEN_DICH_TIEP_THI WHERE MaCD = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy chiến dịch.' });

  const { TenCD, MucTieu, KenhTiepCan, NgayBatDau, NgayKetThuc, TrangThai, KetQua } = req.body || {};
  const start = NgayBatDau || existing.NgayBatDau;
  const end = NgayKetThuc || existing.NgayKetThuc;
  if (end < start) {
    return res.status(400).json({ error: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu.' });
  }

  db.prepare(`
    UPDATE CHIEN_DICH_TIEP_THI
    SET TenCD = ?, MucTieu = ?, KenhTiepCan = ?, NgayBatDau = ?, NgayKetThuc = ?, TrangThai = ?, KetQua = ?
    WHERE MaCD = ?
  `).run(
    TenCD !== undefined ? TenCD.trim() : existing.TenCD,
    MucTieu !== undefined ? MucTieu : existing.MucTieu,
    KenhTiepCan !== undefined ? KenhTiepCan.trim() : existing.KenhTiepCan,
    start,
    end,
    TrangThai || existing.TrangThai,
    KetQua !== undefined ? KetQua : existing.KetQua,
    id
  );
  return res.json({ campaign: db.prepare('SELECT * FROM CHIEN_DICH_TIEP_THI WHERE MaCD = ?').get(id) });
});

// ======================== FR-41 & FR-06: NHÂN VIÊN & TÀI KHOẢN ========================
router.get('/staff', requireRoles('Admin', 'QuanLy'), (_req, res) => {
  const db = getDb();
  const data = db
    .prepare(`
      SELECT nv.*, tk.MaTK, tk.TenDangNhap, tk.TrangThaiTK
      FROM NHAN_VIEN nv
      LEFT JOIN TAI_KHOAN tk ON tk.MaNV = nv.MaNV
      ORDER BY nv.MaNV ASC
    `)
    .all();
  return res.json({ data });
});

router.post('/staff', requireRoles('Admin'), (req, res) => {
  const { HoTen, SoDienThoai, Email, VaiTro, TenDangNhap, MatKhau } = req.body || {};
  if (!HoTen || !VaiTro || !TenDangNhap || !MatKhau) {
    return res.status(400).json({ error: 'Họ tên, vai trò, tên đăng nhập và mật khẩu là bắt buộc.' });
  }
  if (String(MatKhau).length < 6) {
    return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
  }

  const db = getDb();
  const dup = db.prepare('SELECT MaTK FROM TAI_KHOAN WHERE TenDangNhap = ?').get(TenDangNhap.trim());
  if (dup) {
    return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại (DR-02).' });
  }

  const created = runTransaction(db, (tx) => {
    const nvRes = tx
      .prepare('INSERT INTO NHAN_VIEN (HoTen, SoDienThoai, Email, VaiTro, TrangThai) VALUES (?, ?, ?, ?, ?)')
      .run(HoTen.trim(), SoDienThoai || null, Email || null, VaiTro, 'HoatDong');
    const maNV = Number(nvRes.lastInsertRowid);
    const hash = bcrypt.hashSync(String(MatKhau), 10);
    tx.prepare('INSERT INTO TAI_KHOAN (TenDangNhap, MatKhauHash, TrangThaiTK, MaNV) VALUES (?, ?, ?, ?)').run(
      TenDangNhap.trim(),
      hash,
      'KichHoat',
      maNV
    );
    return tx
      .prepare(`
        SELECT nv.*, tk.MaTK, tk.TenDangNhap, tk.TrangThaiTK
        FROM NHAN_VIEN nv JOIN TAI_KHOAN tk ON tk.MaNV = nv.MaNV
        WHERE nv.MaNV = ?
      `)
      .get(maNV);
  });

  return res.status(201).json({ staff: created });
});

router.put('/staff/:id', requireRoles('Admin'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM NHAN_VIEN WHERE MaNV = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const { HoTen, SoDienThoai, Email, VaiTro, TrangThai, TrangThaiTK } = req.body || {};

  db.prepare(`
    UPDATE NHAN_VIEN SET HoTen = ?, SoDienThoai = ?, Email = ?, VaiTro = ?, TrangThai = ?
    WHERE MaNV = ?
  `).run(
    HoTen !== undefined ? HoTen.trim() : existing.HoTen,
    SoDienThoai !== undefined ? SoDienThoai : existing.SoDienThoai,
    Email !== undefined ? Email : existing.Email,
    VaiTro || existing.VaiTro,
    TrangThai || existing.TrangThai,
    id
  );

  if (TrangThaiTK && ['Khoa', 'KichHoat'].includes(TrangThaiTK)) {
    db.prepare('UPDATE TAI_KHOAN SET TrangThaiTK = ? WHERE MaNV = ?').run(TrangThaiTK, id);
  }

  const updated = db
    .prepare(`
      SELECT nv.*, tk.MaTK, tk.TenDangNhap, tk.TrangThaiTK
      FROM NHAN_VIEN nv LEFT JOIN TAI_KHOAN tk ON tk.MaNV = nv.MaNV
      WHERE nv.MaNV = ?
    `)
    .get(id);
  return res.json({ staff: updated });
});

// FR-06: Admin đặt lại mật khẩu cho nhân viên
router.post('/staff/:id/reset-password', requireRoles('Admin'), (req, res) => {
  const { matKhauMoi } = req.body || {};
  if (!matKhauMoi || String(matKhauMoi).length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }
  const db = getDb();
  const hash = bcrypt.hashSync(String(matKhauMoi), 10);
  const resUpd = db.prepare('UPDATE TAI_KHOAN SET MatKhauHash = ? WHERE MaNV = ?').run(hash, Number(req.params.id));
  if (resUpd.changes === 0) return res.status(404).json({ error: 'Không tìm thấy tài khoản của nhân viên.' });
  return res.json({ message: 'Đã đặt lại mật khẩu thành công.' });
});

module.exports = router;
