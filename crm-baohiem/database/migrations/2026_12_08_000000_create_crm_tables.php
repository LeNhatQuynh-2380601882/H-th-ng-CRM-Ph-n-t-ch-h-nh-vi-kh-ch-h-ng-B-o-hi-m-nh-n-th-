<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * 11 bảng theo mục 4 của SRS (IS017). Thứ tự tạo bảng tuân theo phụ thuộc khóa ngoại.
 * Các cột đánh dấu [ĐỀ XUẤT] không có trong đặc tả gốc, cần chốt với giảng viên (SRS mục 10.3).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('NHAN_VIEN', function (Blueprint $t) {
            $t->id('MaNV');
            $t->string('HoTen', 100);
            $t->string('SoDienThoai', 20)->nullable();
            $t->string('Email', 120)->nullable();
            $t->enum('VaiTro', ['Admin', 'QuanLy', 'TuVanVien']);
            $t->enum('TrangThai', ['HoatDong', 'NgungHoatDong'])->default('HoatDong');
        });

        Schema::create('TAI_KHOAN', function (Blueprint $t) {
            $t->id('MaTK');
            $t->string('TenDangNhap', 60)->unique();
            $t->string('MatKhauHash');
            $t->enum('TrangThaiTK', ['Khoa', 'KichHoat'])->default('KichHoat');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
        });

        Schema::create('SAN_PHAM_BAO_HIEM', function (Blueprint $t) {
            $t->id('MaSP');
            $t->string('TenSP', 150);
            $t->string('LoaiSP', 80);
            $t->text('QuyenLoiChinh')->nullable();
            $t->unsignedSmallInteger('ThoiHan'); // năm
            $t->enum('TrangThai', ['DangBan', 'NgungBan'])->default('DangBan');
        });

        Schema::create('CHIEN_DICH_TIEP_THI', function (Blueprint $t) {
            $t->id('MaCD');
            $t->string('TenCD', 150);
            $t->text('MucTieu')->nullable();
            $t->string('KenhTiepCan', 80);
            $t->date('NgayBatDau');
            $t->date('NgayKetThuc');
            $t->enum('TrangThai', ['DangChay', 'KetThuc'])->default('DangChay');
            $t->text('KetQua')->nullable();
        });

        Schema::create('KHACH_HANG_TIEM_NANG', function (Blueprint $t) {
            $t->id('MaKHTN');
            $t->string('HoTen', 100);
            $t->string('SoDienThoai', 20)->nullable();
            $t->string('Email', 120)->nullable();
            $t->string('NguonTiepCan', 60);
            $t->enum('NhuCauBH', ['TichLuy', 'GiaoDuc', 'HuuTri', 'YTe']);
            $t->enum('MucDoQuanTam', ['Nong', 'Am', 'Lanh'])->default('Am');
            $t->enum('TrangThai', ['Moi', 'DangTuVan', 'DaChuyenDoi', 'ThatBai'])->default('Moi');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
            $t->foreignId('MaCD')->nullable()->constrained('CHIEN_DICH_TIEP_THI', 'MaCD');
            $t->timestamp('NgayTao')->useCurrent(); // [ĐỀ XUẤT] để tính "Lead mới trong tháng"
            $t->index(['MaNV', 'TrangThai']);
        });

        Schema::create('KHACH_HANG', function (Blueprint $t) {
            $t->id('MaKH');
            $t->string('HoTen', 100);
            $t->date('NgaySinh')->nullable();
            $t->string('SoDienThoai', 20)->nullable();
            $t->string('Email', 120)->nullable();
            $t->string('DiaChi', 255)->nullable();
            $t->enum('TrangThai', ['DangHieuLuc', 'TiemNangTaiTuc'])->default('DangHieuLuc');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
            $t->foreignId('MaKHTN')->nullable()->constrained('KHACH_HANG_TIEM_NANG', 'MaKHTN');
            $t->timestamp('NgayTao')->useCurrent(); // [ĐỀ XUẤT]
        });

        Schema::create('CO_HOI_BAN_HANG', function (Blueprint $t) {
            $t->id('MaCoHoi');
            $t->enum('GiaiDoanTuVan', [
                'KhaoSatNhuCau', 'TrinhBayMinhHoa', 'NopHoSoYCBH', 'ThamDinh', 'ChotThanhCong', 'ThatBai',
            ])->default('KhaoSatNhuCau');
            $t->decimal('PhiDuKien', 15, 0); // VNĐ/năm
            $t->date('NgayDuKienHoanTat')->nullable();
            $t->enum('KetQua', ['ThanhCong', 'ThatBai', 'DangXuLy'])->default('DangXuLy');
            $t->text('LyDoThatBai')->nullable();
            $t->foreignId('MaKHTN')->nullable()->constrained('KHACH_HANG_TIEM_NANG', 'MaKHTN');
            $t->foreignId('MaKH')->nullable()->constrained('KHACH_HANG', 'MaKH');
            $t->foreignId('MaSP')->constrained('SAN_PHAM_BAO_HIEM', 'MaSP');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
            $t->timestamp('NgayTao')->useCurrent(); // [ĐỀ XUẤT]
        });

        Schema::create('HOP_DONG_BAO_HIEM', function (Blueprint $t) {
            $t->id('MaHD');
            $t->date('NgayHieuLuc');
            $t->unsignedSmallInteger('ThoiHan');
            $t->decimal('PhiDinhKy', 15, 0);
            $t->enum('TanSuatDongPhi', ['Thang', 'Quy', 'Nam'])->default('Nam'); // [ĐỀ XUẤT]
            $t->date('KyDongPhiTiepTheo');
            $t->enum('TrangThai', ['HieuLuc', 'ChoDongPhi', 'MatHieuLuc', 'DaHuy'])->default('HieuLuc');
            $t->foreignId('MaKH')->constrained('KHACH_HANG', 'MaKH');
            $t->foreignId('MaSP')->constrained('SAN_PHAM_BAO_HIEM', 'MaSP');
            $t->foreignId('MaCoHoi')->unique()->constrained('CO_HOI_BAN_HANG', 'MaCoHoi'); // DR-08
            $t->index('KyDongPhiTiepTheo');
        });

        Schema::create('LICH_SU_TUONG_TAC', function (Blueprint $t) {
            $t->id('MaLSTT');
            $t->dateTime('ThoiGian');
            $t->enum('HinhThucLienHe', ['GoiDien', 'GapTrucTiep', 'Zalo', 'Email']);
            $t->text('NoiDung')->nullable();
            $t->text('KetQua')->nullable();
            $t->foreignId('MaKHTN')->nullable()->constrained('KHACH_HANG_TIEM_NANG', 'MaKHTN');
            $t->foreignId('MaKH')->nullable()->constrained('KHACH_HANG', 'MaKH');
            $t->foreignId('MaSP')->nullable()->constrained('SAN_PHAM_BAO_HIEM', 'MaSP');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
        });

        Schema::create('LICH_HEN', function (Blueprint $t) {
            $t->id('MaLichHen');
            $t->dateTime('ThoiGianHen');
            $t->string('NoiDung', 255);
            $t->enum('TrangThai', ['SapToi', 'HoanThanh', 'Huy'])->default('SapToi');
            $t->foreignId('MaKHTN')->nullable()->constrained('KHACH_HANG_TIEM_NANG', 'MaKHTN');
            $t->foreignId('MaKH')->nullable()->constrained('KHACH_HANG', 'MaKH');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
        });

        Schema::create('YEU_CAU_HO_TRO', function (Blueprint $t) {
            $t->id('MaYCHT');
            $t->text('NoiDung');
            $t->dateTime('NgayTiepNhan');
            $t->enum('TrangThai', ['TiepNhan', 'DangXuLy', 'DaGiaiQuyet'])->default('TiepNhan');
            $t->foreignId('MaKH')->constrained('KHACH_HANG', 'MaKH');
            $t->foreignId('MaHD')->constrained('HOP_DONG_BAO_HIEM', 'MaHD');
            $t->foreignId('MaNV')->constrained('NHAN_VIEN', 'MaNV');
        });
    }

    public function down(): void
    {
        foreach ([
            'YEU_CAU_HO_TRO', 'LICH_HEN', 'LICH_SU_TUONG_TAC', 'HOP_DONG_BAO_HIEM', 'CO_HOI_BAN_HANG',
            'KHACH_HANG', 'KHACH_HANG_TIEM_NANG', 'CHIEN_DICH_TIEP_THI', 'SAN_PHAM_BAO_HIEM', 'TAI_KHOAN', 'NHAN_VIEN',
        ] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
