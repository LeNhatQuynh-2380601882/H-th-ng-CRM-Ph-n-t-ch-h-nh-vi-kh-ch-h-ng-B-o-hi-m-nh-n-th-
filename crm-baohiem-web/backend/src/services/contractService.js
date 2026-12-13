const { runTransaction } = require('../db/database');
const { assertAccess } = require('../middleware/rbac');
const { addPeriodToDate } = require('./closeDealService');

const DEFAULT_RED_DAYS = Number(process.env.ALERT_RED_DAYS || 7);
const DEFAULT_YELLOW_DAYS = Number(process.env.ALERT_YELLOW_DAYS || 30);

function daysBetweenToday(dateStr) {
  const today = new Date();
  const startToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  return Math.round((target - startToday) / (1000 * 60 * 60 * 24));
}

function enrichContractAlert(contract, redDays = DEFAULT_RED_DAYS, yellowDays = DEFAULT_YELLOW_DAYS) {
  const soNgayConLai = daysBetweenToday(contract.KyDongPhiTiepTheo);
  let canhBaoMau = 'green';
  let canhBaoNhan = `Còn ${soNgayConLai} ngày`;

  if (contract.TrangThai === 'DaHuy' || contract.TrangThai === 'MatHieuLuc') {
    canhBaoMau = 'gray';
    canhBaoNhan = contract.TrangThai === 'DaHuy' ? 'Đã hủy' : 'Mất hiệu lực';
  } else if (soNgayConLai < 0) {
    canhBaoMau = 'red';
    canhBaoNhan = `Quá hạn ${Math.abs(soNgayConLai)} ngày`;
  } else if (soNgayConLai < redDays) {
    canhBaoMau = 'red';
    canhBaoNhan = soNgayConLai === 0 ? 'Đến hạn hôm nay' : `Còn ${soNgayConLai} ngày (Khẩn)`;
  } else if (soNgayConLai <= yellowDays) {
    canhBaoMau = 'yellow';
    canhBaoNhan = `Còn ${soNgayConLai} ngày (Sắp đến hạn)`;
  }

  return {
    ...contract,
    SoNgayConLai: soNgayConLai,
    CanhBaoMau: canhBaoMau,
    CanhBaoNhan: canhBaoNhan,
  };
}

/**
 * FR-31: Tự động chuyển trạng thái ChoDongPhi (quá hạn) và MatHieuLuc (quá hạn > 60 ngày).
 */
function syncOverdueContracts(db) {
  const today = new Date().toISOString().slice(0, 10);
  const d60 = new Date();
  d60.setDate(d60.getDate() - 60);
  const lapseCutoff = d60.toISOString().slice(0, 10);

  const toWaiting = db
    .prepare(`
      UPDATE HOP_DONG_BAO_HIEM
      SET TrangThai = 'ChoDongPhi'
      WHERE TrangThai = 'HieuLuc' AND KyDongPhiTiepTheo < ?
    `)
    .run(today);

  const toLapsed = db
    .prepare(`
      UPDATE HOP_DONG_BAO_HIEM
      SET TrangThai = 'MatHieuLuc'
      WHERE TrangThai = 'ChoDongPhi' AND KyDongPhiTiepTheo < ?
    `)
    .run(lapseCutoff);

  return {
    movedToChoDongPhi: toWaiting.changes,
    movedToMatHieuLuc: toLapsed.changes,
  };
}

/**
 * FR-30: Ghi nhận đã đóng phí -> cập nhật KyDongPhiTiepTheo sang kỳ kế tiếp, đưa TrangThai về HieuLuc,
 * tạo lịch nhắc phí kỳ mới và ghi LICH_SU_TUONG_TAC.
 */
function recordFeePayment(db, maHD, user, note = '') {
  return runTransaction(db, (tx) => {
    const hd = tx
      .prepare(`
        SELECT hd.*, kh.MaNV, sp.TenSP
        FROM HOP_DONG_BAO_HIEM hd
        JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
        JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
        WHERE hd.MaHD = ?
      `)
      .get(maHD);

    if (!hd) {
      const err = new Error('Không tìm thấy hợp đồng.');
      err.status = 404;
      throw err;
    }
    assertAccess(user, hd.MaNV);

    if (hd.TrangThai === 'DaHuy') {
      const err = new Error('Không thể ghi nhận đóng phí cho hợp đồng đã hủy.');
      err.status = 400;
      throw err;
    }

    const nextDue = addPeriodToDate(hd.KyDongPhiTiepTheo, hd.TanSuatDongPhi || 'Nam');
    tx.prepare(`
      UPDATE HOP_DONG_BAO_HIEM
      SET KyDongPhiTiepTheo = ?, TrangThai = 'HieuLuc'
      WHERE MaHD = ?
    `).run(nextDue, maHD);

    const hdCode = `HD-${String(maHD).padStart(4, '0')}`;
    tx.prepare(`
      INSERT INTO LICH_HEN (ThoiGianHen, NoiDung, TrangThai, MaKH, MaNV)
      VALUES (?, ?, 'SapToi', ?, ?)
    `).run(`${nextDue} 09:00:00`, `Nhắc đóng phí định kỳ hợp đồng #${hdCode} (${hd.TenSP})`, hd.MaKH, hd.MaNV);

    tx.prepare(`
      INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKH, MaSP, MaNV)
      VALUES ('GoiDien', ?, ?, ?, ?, ?)
    `).run(
      `Ghi nhận khách hàng đã đóng phí định kỳ cho hợp đồng #${hdCode}. ${note}`.trim(),
      `Hợp đồng duy trì Hiệu lực. Kỳ đóng phí tiếp theo: ${nextDue}.`,
      hd.MaKH,
      hd.MaSP,
      user.MaNV
    );

    return tx.prepare('SELECT * FROM HOP_DONG_BAO_HIEM WHERE MaHD = ?').get(maHD);
  });
}

module.exports = {
  DEFAULT_RED_DAYS,
  DEFAULT_YELLOW_DAYS,
  enrichContractAlert,
  syncOverdueContracts,
  recordFeePayment,
};
