const { runTransaction } = require('../db/database');
const { assertAccess } = require('../middleware/rbac');

function addPeriodToDate(dateStr, tanSuat) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (tanSuat === 'Thang') {
    dt.setUTCMonth(dt.getUTCMonth() + 1);
  } else if (tanSuat === 'Quy') {
    dt.setUTCMonth(dt.getUTCMonth() + 3);
  } else {
    dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  }
  return dt.toISOString().slice(0, 10);
}

/**
 * Luồng 2 (SRS mục 5.2): Chốt cơ hội và tự động phát hành hợp đồng trong MỘT giao dịch ACID duy nhất.
 * - Đảm bảo idempotent (AC-05): bấm chốt lặp lại trả về hợp đồng đã tạo, không sinh hợp đồng thứ 2.
 * - Nếu lỗi ở bất kỳ bước nào: ROLLBACK toàn bộ (AC-04).
 */
function closeDealAndIssueContract(db, maCoHoi, user, options = {}) {
  const {
    ngayHieuLuc = new Date().toISOString().slice(0, 10),
    tanSuatDongPhi = 'Nam',
    phiDinhKy,
    thoiHan,
    _onBeforeContractInsert,
  } = options;

  if (!['Thang', 'Quy', 'Nam'].includes(tanSuatDongPhi)) {
    const err = new Error('Tần suất đóng phí không hợp lệ (chỉ nhận Thang, Quy, Nam).');
    err.status = 400;
    throw err;
  }

  return runTransaction(db, (tx) => {
    // Bước 1: Kiểm tra cơ hội, quyền truy cập và tính idempotent
    const deal = tx
      .prepare(`
        SELECT ch.*, sp.ThoiHan AS SpThoiHan, sp.TenSP
        FROM CO_HOI_BAN_HANG ch
        JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = ch.MaSP
        WHERE ch.MaCoHoi = ?
      `)
      .get(maCoHoi);

    if (!deal) {
      const err = new Error('Không tìm thấy cơ hội bán hàng.');
      err.status = 404;
      throw err;
    }

    assertAccess(user, deal.MaNV);

    // Kiểm tra idempotent: đã có hợp đồng cho MaCoHoi này chưa? (DR-08, AC-05)
    const existingContract = tx
      .prepare('SELECT * FROM HOP_DONG_BAO_HIEM WHERE MaCoHoi = ?')
      .get(maCoHoi);

    if (existingContract) {
      return {
        alreadyClosed: true,
        MaCoHoi: deal.MaCoHoi,
        MaKH: existingContract.MaKH,
        MaHD: existingContract.MaHD,
        contract: existingContract,
        message: `Cơ hội đã được chốt trước đó (Mã KH: #KH-${existingContract.MaKH}, Mã HĐ: #HD-${String(existingContract.MaHD).padStart(4, '0')}).`,
      };
    }

    if (deal.KetQua !== 'DangXuLy') {
      const err = new Error('Chỉ có thể chốt cơ hội đang ở trạng thái Đang xử lý.');
      err.status = 409;
      throw err;
    }

    // Bước 2: Cập nhật CO_HOI_BAN_HANG -> ChotThanhCong / ThanhCong
    tx.prepare(`
      UPDATE CO_HOI_BAN_HANG
      SET GiaiDoanTuVan = 'ChotThanhCong', KetQua = 'ThanhCong', LyDoThatBai = NULL
      WHERE MaCoHoi = ?
    `).run(maCoHoi);

    // Bước 3: Rẽ nhánh Lead -> KHACH_HANG (AC-02) hoặc giữ nguyên KH hiện hữu (AC-03 upsell)
    let maKH = deal.MaKH;
    let createdNewCustomer = false;

    if (!maKH && deal.MaKHTN) {
      const lead = tx
        .prepare('SELECT * FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?')
        .get(deal.MaKHTN);

      if (!lead) {
        const err = new Error('Không tìm thấy Lead liên kết với cơ hội.');
        err.status = 404;
        throw err;
      }

      const khRes = tx
        .prepare(`
          INSERT INTO KHACH_HANG (HoTen, SoDienThoai, Email, TrangThai, MaNV, MaKHTN)
          VALUES (?, ?, ?, 'DangHieuLuc', ?, ?)
        `)
        .run(lead.HoTen, lead.SoDienThoai, lead.Email, deal.MaNV, lead.MaKHTN);

      maKH = Number(khRes.lastInsertRowid);
      createdNewCustomer = true;

      tx.prepare('UPDATE CO_HOI_BAN_HANG SET MaKH = ? WHERE MaCoHoi = ?').run(maKH, maCoHoi);
      tx.prepare("UPDATE KHACH_HANG_TIEM_NANG SET TrangThai = 'DaChuyenDoi' WHERE MaKHTN = ?").run(
        lead.MaKHTN
      );
    }

    if (!maKH) {
      const err = new Error('Cơ hội thiếu thông tin khách hàng để phát hành hợp đồng.');
      err.status = 400;
      throw err;
    }

    // Hook phục vụ kiểm thử rollback (AC-04)
    if (typeof _onBeforeContractInsert === 'function') {
      _onBeforeContractInsert(tx);
    }

    // Bước 4: Tạo HOP_DONG_BAO_HIEM
    const finalPhi = Number(phiDinhKy || deal.PhiDuKien);
    const finalThoiHan = Number(thoiHan || deal.SpThoiHan);
    if (!(finalPhi > 0) || !(finalThoiHan > 0)) {
      const err = new Error('Phí định kỳ và thời hạn hợp đồng phải lớn hơn 0.');
      err.status = 400;
      throw err;
    }

    const kyDongPhiTiepTheo = addPeriodToDate(ngayHieuLuc, tanSuatDongPhi);

    const hdRes = tx
      .prepare(`
        INSERT INTO HOP_DONG_BAO_HIEM
          (NgayHieuLuc, ThoiHan, PhiDinhKy, TanSuatDongPhi, KyDongPhiTiepTheo, TrangThai, MaKH, MaSP, MaCoHoi)
        VALUES (?, ?, ?, ?, ?, 'HieuLuc', ?, ?, ?)
      `)
      .run(ngayHieuLuc, finalThoiHan, finalPhi, tanSuatDongPhi, kyDongPhiTiepTheo, maKH, deal.MaSP, maCoHoi);

    const maHD = Number(hdRes.lastInsertRowid);

    // Bước 5: Sinh LICH_HEN nhắc đóng phí tại KyDongPhiTiepTheo
    const hdCode = `HD-${String(maHD).padStart(4, '0')}`;
    const lhRes = tx
      .prepare(`
        INSERT INTO LICH_HEN (ThoiGianHen, NoiDung, TrangThai, MaKHTN, MaKH, MaNV)
        VALUES (?, ?, 'SapToi', ?, ?, ?)
      `)
      .run(
        `${kyDongPhiTiepTheo} 09:00:00`,
        `Nhắc đóng phí định kỳ hợp đồng #${hdCode} (${deal.TenSP})`,
        deal.MaKHTN || null,
        maKH,
        deal.MaNV
      );

    // Bước 6: Ghi nhật ký vào LICH_SU_TUONG_TAC
    tx.prepare(`
      INSERT INTO LICH_SU_TUONG_TAC (HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, MaNV)
      VALUES ('GapTrucTiep', ?, ?, ?, ?, ?, ?)
    `).run(
      `Chốt cơ hội #${maCoHoi} và phát hành hợp đồng #${hdCode} - Sản phẩm: ${deal.TenSP}.`,
      `Phát hành thành công. Phí định kỳ: ${finalPhi.toLocaleString('vi-VN')} VNĐ/${tanSuatDongPhi}. Kỳ đóng phí tiếp theo: ${kyDongPhiTiepTheo}.`,
      deal.MaKHTN || null,
      maKH,
      deal.MaSP,
      user.MaNV
    );

    const contract = tx.prepare('SELECT * FROM HOP_DONG_BAO_HIEM WHERE MaHD = ?').get(maHD);

    return {
      alreadyClosed: false,
      createdNewCustomer,
      MaCoHoi: maCoHoi,
      MaKH: maKH,
      MaHD: maHD,
      MaLichHen: Number(lhRes.lastInsertRowid),
      contract,
      message: `Phát hành hợp đồng thành công! Mã khách hàng: #KH-${maKH}, Mã hợp đồng: #${hdCode}.`,
    };
  });
}

module.exports = {
  addPeriodToDate,
  closeDealAndIssueContract,
};
