/**
 * Khởi tạo 11 bảng đạt chuẩn 3NF theo Mục 4 SRS (IS017).
 * Mọi ràng buộc khóa ngoại (DR-01) và miền giá trị (4.2) được thực thi trực tiếp tại CSDL.
 */
function initSchema(db) {
  db.exec(`
    -- 1. NHAN_VIEN
    CREATE TABLE IF NOT EXISTS NHAN_VIEN (
      MaNV INTEGER PRIMARY KEY AUTOINCREMENT,
      HoTen TEXT NOT NULL,
      SoDienThoai TEXT,
      Email TEXT,
      VaiTro TEXT NOT NULL CHECK (VaiTro IN ('Admin', 'QuanLy', 'TuVanVien')),
      TrangThai TEXT NOT NULL DEFAULT 'HoatDong' CHECK (TrangThai IN ('HoatDong', 'NgungHoatDong'))
    );

    -- 2. TAI_KHOAN (DR-02: TenDangNhap duy nhất, lưu mật khẩu dạng hash)
    CREATE TABLE IF NOT EXISTS TAI_KHOAN (
      MaTK INTEGER PRIMARY KEY AUTOINCREMENT,
      TenDangNhap TEXT NOT NULL UNIQUE,
      MatKhauHash TEXT NOT NULL,
      TrangThaiTK TEXT NOT NULL DEFAULT 'KichHoat' CHECK (TrangThaiTK IN ('Khoa', 'KichHoat')),
      MaNV INTEGER NOT NULL,
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT
    );

    -- 3. SAN_PHAM_BAO_HIEM
    CREATE TABLE IF NOT EXISTS SAN_PHAM_BAO_HIEM (
      MaSP INTEGER PRIMARY KEY AUTOINCREMENT,
      TenSP TEXT NOT NULL,
      LoaiSP TEXT NOT NULL,
      QuyenLoiChinh TEXT,
      ThoiHan INTEGER NOT NULL CHECK (ThoiHan > 0),
      TrangThai TEXT NOT NULL DEFAULT 'DangBan' CHECK (TrangThai IN ('DangBan', 'NgungBan'))
    );

    -- 4. CHIEN_DICH_TIEP_THI (DR-06: NgayKetThuc >= NgayBatDau)
    CREATE TABLE IF NOT EXISTS CHIEN_DICH_TIEP_THI (
      MaCD INTEGER PRIMARY KEY AUTOINCREMENT,
      TenCD TEXT NOT NULL,
      MucTieu TEXT,
      KenhTiepCan TEXT NOT NULL,
      NgayBatDau TEXT NOT NULL,
      NgayKetThuc TEXT NOT NULL,
      TrangThai TEXT NOT NULL DEFAULT 'DangChay' CHECK (TrangThai IN ('DangChay', 'KetThuc')),
      KetQua TEXT,
      CHECK (NgayKetThuc >= NgayBatDau)
    );

    -- 5. KHACH_HANG_TIEM_NANG (Lead)
    CREATE TABLE IF NOT EXISTS KHACH_HANG_TIEM_NANG (
      MaKHTN INTEGER PRIMARY KEY AUTOINCREMENT,
      HoTen TEXT NOT NULL,
      SoDienThoai TEXT,
      Email TEXT,
      NguonTiepCan TEXT NOT NULL,
      NhuCauBH TEXT NOT NULL CHECK (NhuCauBH IN ('TichLuy', 'GiaoDuc', 'HuuTri', 'YTe')),
      MucDoQuanTam TEXT NOT NULL DEFAULT 'Am' CHECK (MucDoQuanTam IN ('Nong', 'Am', 'Lanh')),
      TrangThai TEXT NOT NULL DEFAULT 'Moi' CHECK (TrangThai IN ('Moi', 'DangTuVan', 'DaChuyenDoi', 'ThatBai')),
      MaNV INTEGER NOT NULL,
      MaCD INTEGER,
      NgayTao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT,
      FOREIGN KEY (MaCD) REFERENCES CHIEN_DICH_TIEP_THI(MaCD) ON DELETE RESTRICT
    );

    -- 6. KHACH_HANG (Khách hàng chính thức)
    CREATE TABLE IF NOT EXISTS KHACH_HANG (
      MaKH INTEGER PRIMARY KEY AUTOINCREMENT,
      HoTen TEXT NOT NULL,
      NgaySinh TEXT,
      SoDienThoai TEXT,
      Email TEXT,
      DiaChi TEXT,
      TrangThai TEXT NOT NULL DEFAULT 'DangHieuLuc' CHECK (TrangThai IN ('DangHieuLuc', 'TiemNangTaiTuc')),
      MaNV INTEGER NOT NULL,
      MaKHTN INTEGER,
      NgayTao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT,
      FOREIGN KEY (MaKHTN) REFERENCES KHACH_HANG_TIEM_NANG(MaKHTN) ON DELETE RESTRICT
    );

    -- 7. CO_HOI_BAN_HANG (DR-03, DR-05, DR-06)
    CREATE TABLE IF NOT EXISTS CO_HOI_BAN_HANG (
      MaCoHoi INTEGER PRIMARY KEY AUTOINCREMENT,
      GiaiDoanTuVan TEXT NOT NULL DEFAULT 'KhaoSatNhuCau' CHECK (
        GiaiDoanTuVan IN ('KhaoSatNhuCau', 'TrinhBayMinhHoa', 'NopHoSoYCBH', 'ThamDinh', 'ChotThanhCong', 'ThatBai')
      ),
      PhiDuKien REAL NOT NULL CHECK (PhiDuKien > 0),
      NgayDuKienHoanTat TEXT,
      KetQua TEXT NOT NULL DEFAULT 'DangXuLy' CHECK (KetQua IN ('ThanhCong', 'ThatBai', 'DangXuLy')),
      LyDoThatBai TEXT,
      MaKHTN INTEGER,
      MaKH INTEGER,
      MaSP INTEGER NOT NULL,
      MaNV INTEGER NOT NULL,
      NgayTao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      CHECK (MaKHTN IS NOT NULL OR MaKH IS NOT NULL),
      CHECK (KetQua != 'ThatBai' OR (LyDoThatBai IS NOT NULL AND length(trim(LyDoThatBai)) > 0)),
      FOREIGN KEY (MaKHTN) REFERENCES KHACH_HANG_TIEM_NANG(MaKHTN) ON DELETE RESTRICT,
      FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH) ON DELETE RESTRICT,
      FOREIGN KEY (MaSP) REFERENCES SAN_PHAM_BAO_HIEM(MaSP) ON DELETE RESTRICT,
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT
    );

    -- 8. HOP_DONG_BAO_HIEM (DR-06, DR-08: MaCoHoi UNIQUE)
    CREATE TABLE IF NOT EXISTS HOP_DONG_BAO_HIEM (
      MaHD INTEGER PRIMARY KEY AUTOINCREMENT,
      NgayHieuLuc TEXT NOT NULL,
      ThoiHan INTEGER NOT NULL CHECK (ThoiHan > 0),
      PhiDinhKy REAL NOT NULL CHECK (PhiDinhKy > 0),
      TanSuatDongPhi TEXT NOT NULL DEFAULT 'Nam' CHECK (TanSuatDongPhi IN ('Thang', 'Quy', 'Nam')),
      KyDongPhiTiepTheo TEXT NOT NULL,
      TrangThai TEXT NOT NULL DEFAULT 'HieuLuc' CHECK (TrangThai IN ('HieuLuc', 'ChoDongPhi', 'MatHieuLuc', 'DaHuy')),
      MaKH INTEGER NOT NULL,
      MaSP INTEGER NOT NULL,
      MaCoHoi INTEGER NOT NULL UNIQUE,
      FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH) ON DELETE RESTRICT,
      FOREIGN KEY (MaSP) REFERENCES SAN_PHAM_BAO_HIEM(MaSP) ON DELETE RESTRICT,
      FOREIGN KEY (MaCoHoi) REFERENCES CO_HOI_BAN_HANG(MaCoHoi) ON DELETE RESTRICT
    );

    -- 9. LICH_SU_TUONG_TAC (DR-04)
    CREATE TABLE IF NOT EXISTS LICH_SU_TUONG_TAC (
      MaLSTT INTEGER PRIMARY KEY AUTOINCREMENT,
      ThoiGian TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      HinhThucLienHe TEXT NOT NULL CHECK (HinhThucLienHe IN ('GoiDien', 'GapTrucTiep', 'Zalo', 'Email')),
      NoiDung TEXT,
      KetQua TEXT,
      MaKHTN INTEGER,
      MaKH INTEGER,
      MaSP INTEGER,
      MaNV INTEGER NOT NULL,
      CHECK (MaKHTN IS NOT NULL OR MaKH IS NOT NULL),
      FOREIGN KEY (MaKHTN) REFERENCES KHACH_HANG_TIEM_NANG(MaKHTN) ON DELETE RESTRICT,
      FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH) ON DELETE RESTRICT,
      FOREIGN KEY (MaSP) REFERENCES SAN_PHAM_BAO_HIEM(MaSP) ON DELETE RESTRICT,
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT
    );

    -- 10. LICH_HEN (DR-04)
    CREATE TABLE IF NOT EXISTS LICH_HEN (
      MaLichHen INTEGER PRIMARY KEY AUTOINCREMENT,
      ThoiGianHen TEXT NOT NULL,
      NoiDung TEXT NOT NULL,
      TrangThai TEXT NOT NULL DEFAULT 'SapToi' CHECK (TrangThai IN ('SapToi', 'HoanThanh', 'Huy')),
      MaKHTN INTEGER,
      MaKH INTEGER,
      MaNV INTEGER NOT NULL,
      CHECK (MaKHTN IS NOT NULL OR MaKH IS NOT NULL),
      FOREIGN KEY (MaKHTN) REFERENCES KHACH_HANG_TIEM_NANG(MaKHTN) ON DELETE RESTRICT,
      FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH) ON DELETE RESTRICT,
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT
    );

    -- 11. YEU_CAU_HO_TRO (Ticket)
    CREATE TABLE IF NOT EXISTS YEU_CAU_HO_TRO (
      MaYCHT INTEGER PRIMARY KEY AUTOINCREMENT,
      NoiDung TEXT NOT NULL,
      NgayTiepNhan TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      TrangThai TEXT NOT NULL DEFAULT 'TiepNhan' CHECK (TrangThai IN ('TiepNhan', 'DangXuLy', 'DaGiaiQuyet')),
      MaKH INTEGER NOT NULL,
      MaHD INTEGER NOT NULL,
      MaNV INTEGER NOT NULL,
      FOREIGN KEY (MaKH) REFERENCES KHACH_HANG(MaKH) ON DELETE RESTRICT,
      FOREIGN KEY (MaHD) REFERENCES HOP_DONG_BAO_HIEM(MaHD) ON DELETE RESTRICT,
      FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN(MaNV) ON DELETE RESTRICT
    );

    -- Chỉ mục tối ưu truy vấn danh sách & Dashboard BI (NFR-05, NFR-06)
    CREATE INDEX IF NOT EXISTS idx_lead_manv_trangthai ON KHACH_HANG_TIEM_NANG(MaNV, TrangThai);
    CREATE INDEX IF NOT EXISTS idx_lead_ngaytao ON KHACH_HANG_TIEM_NANG(NgayTao);
    CREATE INDEX IF NOT EXISTS idx_lead_macd ON KHACH_HANG_TIEM_NANG(MaCD);
    CREATE INDEX IF NOT EXISTS idx_kh_manv ON KHACH_HANG(MaNV);
    CREATE INDEX IF NOT EXISTS idx_deal_manv_stage ON CO_HOI_BAN_HANG(MaNV, GiaiDoanTuVan);
    CREATE INDEX IF NOT EXISTS idx_hd_kydongphi ON HOP_DONG_BAO_HIEM(KyDongPhiTiepTheo);
    CREATE INDEX IF NOT EXISTS idx_hd_makh ON HOP_DONG_BAO_HIEM(MaKH);
    CREATE INDEX IF NOT EXISTS idx_lstt_makh ON LICH_SU_TUONG_TAC(MaKH);
    CREATE INDEX IF NOT EXISTS idx_lstt_makhtn ON LICH_SU_TUONG_TAC(MaKHTN);
    CREATE INDEX IF NOT EXISTS idx_lichhen_manv_time ON LICH_HEN(MaNV, ThoiGianHen);
    CREATE INDEX IF NOT EXISTS idx_ticket_manv_status ON YEU_CAU_HO_TRO(MaNV, TrangThai);
  `);
}

module.exports = { initSchema };
