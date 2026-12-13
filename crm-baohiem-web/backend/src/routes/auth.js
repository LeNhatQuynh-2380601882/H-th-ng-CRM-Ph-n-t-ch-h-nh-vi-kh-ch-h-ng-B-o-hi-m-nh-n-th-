const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db/database');
const { signToken, authenticate } = require('../middleware/auth');

const router = express.Router();

// FR-01, FR-02, AC-08: Đăng nhập
router.post('/login', (req, res) => {
  const { tenDangNhap, matKhau } = req.body || {};
  if (!tenDangNhap || !matKhau) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
  }

  const db = getDb();
  const account = db
    .prepare(`
      SELECT tk.MaTK, tk.TenDangNhap, tk.MatKhauHash, tk.TrangThaiTK, tk.MaNV,
             nv.HoTen, nv.Email, nv.SoDienThoai, nv.VaiTro, nv.TrangThai AS TrangThaiNV
      FROM TAI_KHOAN tk
      JOIN NHAN_VIEN nv ON nv.MaNV = tk.MaNV
      WHERE tk.TenDangNhap = ?
    `)
    .get(String(tenDangNhap).trim());

  if (!account) {
    return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
  }

  if (account.TrangThaiTK === 'Khoa') {
    return res.status(403).json({ error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.' });
  }
  if (account.TrangThaiNV === 'NgungHoatDong') {
    return res.status(403).json({ error: 'Nhân viên đã ngừng hoạt động, không thể đăng nhập.' });
  }

  const valid = bcrypt.compareSync(String(matKhau), account.MatKhauHash);
  if (!valid) {
    return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
  }

  const token = signToken({ MaTK: account.MaTK, MaNV: account.MaNV, VaiTro: account.VaiTro });
  const { MatKhauHash, ...safeUser } = account;

  return res.json({ token, user: safeUser });
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

// FR-06: Đổi mật khẩu
router.post('/change-password', authenticate, (req, res) => {
  const { matKhauCu, matKhauMoi } = req.body || {};
  if (!matKhauCu || !matKhauMoi || String(matKhauMoi).length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }

  const db = getDb();
  const tk = db.prepare('SELECT * FROM TAI_KHOAN WHERE MaTK = ?').get(req.user.MaTK);
  if (!bcrypt.compareSync(String(matKhauCu), tk.MatKhauHash)) {
    return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
  }

  const newHash = bcrypt.hashSync(String(matKhauMoi), 10);
  db.prepare('UPDATE TAI_KHOAN SET MatKhauHash = ? WHERE MaTK = ?').run(newHash, req.user.MaTK);
  return res.json({ message: 'Đổi mật khẩu thành công.' });
});

router.post('/logout', authenticate, (_req, res) => {
  return res.json({ message: 'Đã đăng xuất.' });
});

module.exports = router;
