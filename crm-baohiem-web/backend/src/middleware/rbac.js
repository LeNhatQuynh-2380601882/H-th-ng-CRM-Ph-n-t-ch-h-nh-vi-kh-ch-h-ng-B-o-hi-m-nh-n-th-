/**
 * Phân quyền theo vai trò (FR-03) và phạm vi dữ liệu (FR-04, NFR-03, AC-07).
 * - Admin: toàn quyền hệ thống (kể cả quản lý nhân viên/tài khoản, hủy hợp đồng).
 * - QuanLy: xem toàn bộ dữ liệu & Dashboard BI, quản lý sản phẩm/chiến dịch, phân công Lead.
 * - TuVanVien: chỉ truy cập bản ghi có MaNV trùng với tài khoản đang đăng nhập.
 */
function isManager(user) {
  return user && (user.VaiTro === 'Admin' || user.VaiTro === 'QuanLy');
}

function isAdmin(user) {
  return user && user.VaiTro === 'Admin';
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.VaiTro)) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện chức năng này.' });
    }
    return next();
  };
}

function canAccessRecord(user, recordMaNV) {
  if (isManager(user)) return true;
  return Number(recordMaNV) === Number(user.MaNV);
}

function assertAccess(user, recordMaNV) {
  if (!canAccessRecord(user, recordMaNV)) {
    const err = new Error('Bạn không có quyền truy cập dữ liệu của tư vấn viên khác.');
    err.status = 403;
    throw err;
  }
}

module.exports = {
  isManager,
  isAdmin,
  requireRoles,
  canAccessRecord,
  assertAccess,
};
