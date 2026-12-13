const jwt = require('jsonwebtoken');
const { getDb } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'is017-crm-baohiem-secret-key-2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const account = db
      .prepare(`
        SELECT tk.MaTK, tk.TenDangNhap, tk.TrangThaiTK, tk.MaNV,
               nv.HoTen, nv.Email, nv.SoDienThoai, nv.VaiTro, nv.TrangThai AS TrangThaiNV
        FROM TAI_KHOAN tk
        JOIN NHAN_VIEN nv ON nv.MaNV = tk.MaNV
        WHERE tk.MaTK = ?
      `)
      .get(decoded.MaTK);

    if (!account) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại.' });
    }
    if (account.TrangThaiTK !== 'KichHoat' || account.TrangThaiNV !== 'HoatDong') {
      return res.status(403).json({ error: 'Tài khoản đã bị khóa hoặc nhân viên đã ngừng hoạt động.' });
    }

    req.user = account;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
  }
}

module.exports = {
  JWT_SECRET,
  signToken,
  authenticate,
};
