const bcrypt = require('bcryptjs');
const { getDb } = require('./database');

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function addDaysDateTime(baseDate, days, hour = 9, minute = 0) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
}

function seedDatabase(db = getDb(), { force = false } = {}) {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM NHAN_VIEN').get();
  if (existing.cnt > 0 && !force) {
    return { seeded: false, message: 'CSDL đã có dữ liệu.' };
  }

  if (force) {
    db.exec('PRAGMA foreign_keys = OFF;');
    const tables = [
      'YEU_CAU_HO_TRO',
      'LICH_HEN',
      'LICH_SU_TUONG_TAC',
      'HOP_DONG_BAO_HIEM',
      'CO_HOI_BAN_HANG',
      'KHACH_HANG',
      'KHACH_HANG_TIEM_NANG',
      'CHIEN_DICH_TIEP_THI',
      'SAN_PHAM_BAO_HIEM',
      'TAI_KHOAN',
      'NHAN_VIEN',
    ];
    for (const t of tables) {
      db.exec(`DELETE FROM ${t};`);
      db.exec(`DELETE FROM sqlite_sequence WHERE name = '${t}';`);
    }
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const today = new Date();
  const passwordHash = bcrypt.hashSync('12345678', 10);

  // 1. NHAN_VIEN + 2. TAI_KHOAN
  const insertNV = db.prepare(
    'INSERT INTO NHAN_VIEN (HoTen, SoDienThoai, Email, VaiTro, TrangThai) VALUES (?, ?, ?, ?, ?)'
  );
  const insertTK = db.prepare(
    'INSERT INTO TAI_KHOAN (TenDangNhap, MatKhauHash, TrangThaiTK, MaNV) VALUES (?, ?, ?, ?)'
  );

  const staffData = [
    ['Lê Nhật Quỳnh', '0901000001', 'admin@baohiemlife.vn', 'Admin', 'HoatDong', 'admin', 'KichHoat'],
    ['Trần Minh Quân', '0901000002', 'quanly@baohiemlife.vn', 'QuanLy', 'HoatDong', 'ql1', 'KichHoat'],
    ['Nguyễn Thu Hà', '0901000011', 'ha.nt@baohiemlife.vn', 'TuVanVien', 'HoatDong', 'tv1', 'KichHoat'],
    ['Phạm Quốc Bảo', '0901000012', 'bao.pq@baohiemlife.vn', 'TuVanVien', 'HoatDong', 'tv2', 'KichHoat'],
    ['Võ Thị Lan Anh', '0901000013', 'anh.vtl@baohiemlife.vn', 'TuVanVien', 'HoatDong', 'tv3', 'KichHoat'],
    ['Đỗ Văn Khóa', '0901000099', 'khoa.dv@baohiemlife.vn', 'TuVanVien', 'HoatDong', 'tv_khoa', 'Khoa'],
  ];

  const nvIds = {};
  for (const [hoTen, sdt, email, vaiTro, trangThai, username, trangThaiTK] of staffData) {
    const res = insertNV.run(hoTen, sdt, email, vaiTro, trangThai);
    const maNV = Number(res.lastInsertRowid);
    insertTK.run(username, passwordHash, trangThaiTK, maNV);
    nvIds[username] = maNV;
  }

  // 3. SAN_PHAM_BAO_HIEM
  const insertSP = db.prepare(
    'INSERT INTO SAN_PHAM_BAO_HIEM (TenSP, LoaiSP, QuyenLoiChinh, ThoiHan, TrangThai) VALUES (?, ?, ?, ?, ?)'
  );
  const products = [
    ['An Tâm Tích Lũy Toàn Diện', 'Tích lũy', 'Bảo vệ sinh mệnh 100% STBH, thưởng duy trì hợp đồng 15%, tích lũy lãi suất linh hoạt.', 15, 'DangBan'],
    ['Học Vấn Vững Tương Lai', 'Giáo dục', 'Đảm bảo quỹ học đại học cho con, miễn đóng phí khi người trụ cột gặp rủi ro.', 18, 'DangBan'],
    ['Hưu Trí An Nhàn 60+', 'Hưu trí', 'Chi trả quyền lợi hưu trí định kỳ từ năm 60 tuổi kèm quyền lợi tử vong & thương tật.', 20, 'DangBan'],
    ['Sức Khỏe Kim Cương Care+', 'Y tế', 'Bảo lãnh viện phí nội/ngoại trú toàn cầu lên đến 2 tỷ đồng/năm, hỗ trợ bệnh hiểm nghèo.', 10, 'DangBan'],
    ['Đầu Tư Linh Hoạt Thịnh Vượng', 'Tích lũy', 'Kết hợp bảo vệ trọn đời và đầu tư quỹ liên kết đơn vị, rút tiền linh hoạt.', 15, 'DangBan'],
  ];
  const spIds = products.map((p) => Number(insertSP.run(...p).lastInsertRowid));

  // 4. CHIEN_DICH_TIEP_THI
  const insertCD = db.prepare(
    'INSERT INTO CHIEN_DICH_TIEP_THI (TenCD, MucTieu, KenhTiepCan, NgayBatDau, NgayKetThuc, TrangThai, KetQua) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const campaigns = [
    ['Bảo Vệ Gia Đình Trẻ Q4', 'Thu hút 200 Lead gia đình có con nhỏ quan tâm gói Giáo dục & Y tế', 'Facebook Ads', addDays(today, -60), addDays(today, 30), 'DangChay', 'Đang chạy tốt, CPL thấp'],
    ['Hội Thảo Hoạch Định Hưu Trí', 'Tư vấn trực tiếp nhóm khách hàng thu nhập cao 35-50 tuổi', 'Hội thảo Offline', addDays(today, -45), addDays(today, 15), 'DangChay', 'Tỷ lệ chuyển đổi cao'],
    ['Chăm Sóc Sức Khỏe Chủ Động', 'Mở rộng khách hàng gói Y tế Care+ qua Zalo OA & Website', 'Zalo OA & Web', addDays(today, -30), addDays(today, 60), 'DangChay', 'Tăng trưởng ổn định'],
    ['Tích Lũy An Toàn Mùa Thu', 'Chiến dịch chạy thử nghiệm gói An Tâm Tích Lũy', 'Google Search', addDays(today, -120), addDays(today, -20), 'KetThuc', 'Đạt 110% KPI Lead'],
  ];
  const cdIds = campaigns.map((c) => Number(insertCD.run(...c).lastInsertRowid));

  // 5. KHACH_HANG_TIEM_NANG (42 Leads phân bố hợp lý cho BI)
  const insertLead = db.prepare(`
    INSERT INTO KHACH_HANG_TIEM_NANG
      (HoTen, SoDienThoai, Email, NguonTiepCan, NhuCauBH, MucDoQuanTam, TrangThai, MaNV, MaCD, NgayTao)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const agentIds = [nvIds.tv1, nvIds.tv2, nvIds.tv3];
  const hoList = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
  const tenDemList = ['Văn', 'Thị', 'Minh', 'Ngọc', 'Quốc', 'Thanh', 'Hoài', 'Gia', 'Đức', 'Phương'];
  const tenList = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hải', 'Hương', 'Khánh', 'Linh', 'Long', 'Mai', 'Nam', 'Nhi', 'Phong', 'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Tuấn'];
  const nhuCauList = ['TichLuy', 'GiaoDuc', 'HuuTri', 'YTe'];
  const nguonList = ['Facebook Ads', 'Website', 'Zalo OA', 'Giới thiệu', 'Hội thảo'];
  const mucDoList = ['Nong', 'Am', 'Lanh'];

  const leadIds = [];
  for (let i = 0; i < 42; i++) {
    const hoTen = `${hoList[i % hoList.length]} ${tenDemList[(i * 3) % tenDemList.length]} ${tenList[(i * 7) % tenList.length]}`;
    const sdt = `09${String(12000000 + i * 137).slice(0, 8)}`;
    const email = `lead${i + 1}@example.com`;
    const nhuCau = nhuCauList[i % 4];
    const nguon = nguonList[i % nguonList.length];
    const mucDo = i < 14 ? 'Nong' : mucDoList[i % 3];
    // 0..11: DaChuyenDoi, 12..25: DangTuVan, 26..37: Moi (trong tháng này), 38..41: ThatBai
    let trangThai = 'Moi';
    let daysAgo = 3 + (i % 10);
    if (i < 12) {
      trangThai = 'DaChuyenDoi';
      daysAgo = 15 + (i % 40);
    } else if (i < 26) {
      trangThai = 'DangTuVan';
      daysAgo = 5 + (i % 20);
    } else if (i >= 38) {
      trangThai = 'ThatBai';
      daysAgo = 20 + (i % 25);
    } else {
      trangThai = 'Moi';
      daysAgo = i % 8; // trong tháng hiện tại để KPI "Lead mới trong tháng" có số liệu rõ
    }

    const maNV = agentIds[i % 3];
    const maCD = i % 5 === 4 ? null : cdIds[i % cdIds.length];
    const ngayTao = addDaysDateTime(today, -daysAgo, 9 + (i % 8), 15);
    const id = Number(insertLead.run(hoTen, sdt, email, nguon, nhuCau, mucDo, trangThai, maNV, maCD, ngayTao).lastInsertRowid);
    leadIds.push({ id, hoTen, sdt, email, nhuCau, maNV, maCD, trangThai });
  }

  // 6. KHACH_HANG (12 khách hàng đã chuyển đổi từ 12 Lead đầu tiên)
  const insertKH = db.prepare(`
    INSERT INTO KHACH_HANG (HoTen, NgaySinh, SoDienThoai, Email, DiaChi, TrangThai, MaNV, MaKHTN, NgayTao)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const addresses = [
    '123 Nguyễn Huệ, Quận 1, TP.HCM',
    '45 Lê Lợi, Quận Hải Châu, Đà Nẵng',
    '88 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
    '210 Võ Văn Tần, Quận 3, TP.HCM',
    '19 Trần Hưng Đạo, Quận Hoàn Kiếm, Hà Nội',
    '77 Phan Xích Long, Phú Nhuận, TP.HCM',
  ];

  const khList = [];
  for (let i = 0; i < 12; i++) {
    const l = leadIds[i];
    const birthYear = 1982 + (i % 15);
    const birthMonth = String((i % 12) + 1).padStart(2, '0');
    const birthDay = String(10 + (i % 18)).padStart(2, '0');
    const trangThaiKH = i % 3 === 0 ? 'TiemNangTaiTuc' : 'DangHieuLuc';
    const ngayTao = addDaysDateTime(today, -(10 + i * 3), 14, 0);
    const maKH = Number(
      insertKH.run(
        l.hoTen,
        `${birthYear}-${birthMonth}-${birthDay}`,
        l.sdt,
        l.email,
        addresses[i % addresses.length],
        trangThaiKH,
        l.maNV,
        l.id,
        ngayTao
      ).lastInsertRowid
    );
    khList.push({ maKH, ...l });
  }

  // 7. CO_HOI_BAN_HANG + 8. HOP_DONG_BAO_HIEM
  const insertDeal = db.prepare(`
    INSERT INTO CO_HOI_BAN_HANG
      (GiaiDoanTuVan, PhiDuKien, NgayDuKienHoanTat, KetQua, LyDoThatBai, MaKHTN, MaKH, MaSP, MaNV, NgayTao)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertHD = db.prepare(`
    INSERT INTO HOP_DONG_BAO_HIEM
      (NgayHieuLuc, ThoiHan, PhiDinhKy, TanSuatDongPhi, KyDongPhiTiepTheo, TrangThai, MaKH, MaSP, MaCoHoi)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const feeTiers = [18000000, 24000000, 32000000, 45000000, 15000000, 28000000];
  // 12 hợp đồng đã chốt thành công (với nhiều mức hạn đóng phí để minh họa cảnh báo Đỏ / Vàng / Xanh)
  const dueDayOffsets = [-5, 2, 5, 10, 18, 25, 45, 90, 120, 180, 240, 320];
  const hdList = [];

  for (let i = 0; i < 12; i++) {
    const kh = khList[i];
    const maSP = spIds[i % spIds.length];
    const phi = feeTiers[i % feeTiers.length];
    const ngayTao = addDaysDateTime(today, -(12 + i * 3), 10, 0);
    const maCoHoi = Number(
      insertDeal.run(
        'ChotThanhCong',
        phi,
        addDays(today, -(5 + i * 2)),
        'ThanhCong',
        null,
        kh.id,
        kh.maKH,
        maSP,
        kh.maNV,
        ngayTao
      ).lastInsertRowid
    );

    const kyTiepTheo = addDays(today, dueDayOffsets[i]);
    const trangThaiHD = dueDayOffsets[i] < 0 ? 'ChoDongPhi' : 'HieuLuc';
    const maHD = Number(
      insertHD.run(
        addDays(today, -(365 - dueDayOffsets[i])),
        products[i % products.length][3],
        phi,
        'Nam',
        kyTiepTheo,
        trangThaiHD,
        kh.maKH,
        maSP,
        maCoHoi
      ).lastInsertRowid
    );
    hdList.push({ maHD, maKH: kh.maKH, maNV: kh.maNV, maSP, kyTiepTheo });
  }

  // 14 cơ hội đang chạy trên Pipeline (trải đều 4 giai đoạn đầu) + 3 cơ hội Thất bại
  const activeStages = [
    'KhaoSatNhuCau', 'KhaoSatNhuCau', 'KhaoSatNhuCau', 'KhaoSatNhuCau',
    'TrinhBayMinhHoa', 'TrinhBayMinhHoa', 'TrinhBayMinhHoa', 'TrinhBayMinhHoa',
    'NopHoSoYCBH', 'NopHoSoYCBH', 'NopHoSoYCBH',
    'ThamDinh', 'ThamDinh', 'ThamDinh',
  ];
  for (let i = 0; i < activeStages.length; i++) {
    const lead = leadIds[12 + i]; // DangTuVan leads
    const maSP = spIds[i % spIds.length];
    const phi = feeTiers[(i + 2) % feeTiers.length];
    insertDeal.run(
      activeStages[i],
      phi,
      addDays(today, 7 + i * 3),
      'DangXuLy',
      null,
      lead.id,
      null,
      maSP,
      lead.maNV,
      addDaysDateTime(today, -(2 + i), 11, 30)
    );
  }

  // 2 cơ hội upsell cho khách hàng hiện hữu (để demo AC-03)
  insertDeal.run(
    'ThamDinh',
    22000000,
    addDays(today, 5),
    'DangXuLy',
    null,
    null,
    khList[0].maKH,
    spIds[3],
    khList[0].maNV,
    addDaysDateTime(today, -3, 15, 0)
  );
  insertDeal.run(
    'TrinhBayMinhHoa',
    30000000,
    addDays(today, 12),
    'DangXuLy',
    null,
    null,
    khList[3].maKH,
    spIds[2],
    khList[3].maNV,
    addDaysDateTime(today, -4, 16, 0)
  );

  // 3 cơ hội thất bại (có LyDoThatBai theo DR-05)
  const failReasons = [
    'Khách hàng chưa cân đối được ngân sách năm nay',
    'Khách hàng chọn sản phẩm của đối thủ cạnh tranh',
    'Không đạt điều kiện sức khỏe khi thẩm định sơ bộ',
  ];
  for (let i = 0; i < 3; i++) {
    const lead = leadIds[38 + i];
    insertDeal.run(
      'ThatBai',
      feeTiers[i],
      addDays(today, -10),
      'ThatBai',
      failReasons[i],
      lead.id,
      null,
      spIds[i],
      lead.maNV,
      addDaysDateTime(today, -(15 + i * 4), 10, 0)
    );
  }

  // 9. LICH_SU_TUONG_TAC
  const insertInteraction = db.prepare(`
    INSERT INTO LICH_SU_TUONG_TAC (ThoiGian, HinhThucLienHe, NoiDung, KetQua, MaKHTN, MaKH, MaSP, MaNV)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const channels = ['GoiDien', 'GapTrucTiep', 'Zalo', 'Email'];
  for (let i = 0; i < 12; i++) {
    const kh = khList[i];
    insertInteraction.run(
      addDaysDateTime(today, -(20 + i), 10, 0),
      channels[i % 4],
      'Tư vấn nhu cầu bảo vệ tài chính gia đình và gửi bảng minh họa quyền lợi.',
      'Khách hàng quan tâm, hẹn buổi gặp ký hồ sơ YCBH.',
      kh.id,
      kh.maKH,
      spIds[i % spIds.length],
      kh.maNV
    );
    insertInteraction.run(
      addDaysDateTime(today, -(5 + (i % 7)), 15, 30),
      'GoiDien',
      'Chăm sóc sau phát hành hợp đồng, hướng dẫn tra cứu quyền lợi và kỳ đóng phí.',
      'Khách hàng hài lòng.',
      null,
      kh.maKH,
      spIds[i % spIds.length],
      kh.maNV
    );
  }

  // 10. LICH_HEN (lịch tư vấn + nhắc đóng phí)
  const insertAppt = db.prepare(`
    INSERT INTO LICH_HEN (ThoiGianHen, NoiDung, TrangThai, MaKHTN, MaKH, MaNV)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 6; i++) {
    const hd = hdList[i];
    insertAppt.run(
      `${hd.kyTiepTheo} 09:00:00`,
      `Nhắc đóng phí định kỳ hợp đồng #HD-${String(hd.maHD).padStart(4, '0')}`,
      'SapToi',
      null,
      hd.maKH,
      hd.maNV
    );
  }
  for (let i = 0; i < 6; i++) {
    const lead = leadIds[12 + i];
    insertAppt.run(
      addDaysDateTime(today, i - 1, 10 + (i % 5), 0),
      `Hẹn trình bày bảng minh họa gói ${lead.nhuCau} cho ${lead.hoTen}`,
      i === 0 ? 'HoanThanh' : 'SapToi',
      lead.id,
      null,
      lead.maNV
    );
  }

  // 11. YEU_CAU_HO_TRO (Tickets)
  const insertTicket = db.prepare(`
    INSERT INTO YEU_CAU_HO_TRO (NoiDung, NgayTiepNhan, TrangThai, MaKH, MaHD, MaNV)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const tickets = [
    ['Khách hàng yêu cầu thay đổi người thụ hưởng trên hợp đồng.', 'TiepNhan', 0],
    ['Hỗ trợ nộp hồ sơ bảo lãnh viện phí điều trị nội trú.', 'DangXuLy', 1],
    ['Cập nhật địa chỉ liên hệ và số điện thoại nhận thông báo phí.', 'DaGiaiQuyet', 2],
    ['Yêu cầu cấp lại bản sao hợp đồng bảo hiểm điện tử.', 'TiepNhan', 3],
    ['Tư vấn bổ sung sản phẩm phụ chăm sóc sức khỏe cho con.', 'DangXuLy', 4],
  ];
  for (const [noiDung, trangThai, idx] of tickets) {
    const hd = hdList[idx];
    insertTicket.run(noiDung, addDaysDateTime(today, -(idx + 1), 13, 45), trangThai, hd.maKH, hd.maHD, hd.maNV);
  }

  return { seeded: true, message: 'Khởi tạo dữ liệu mẫu thành công.' };
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  const res = seedDatabase(getDb(), { force });
  console.log(res.message);
}

module.exports = { seedDatabase };
