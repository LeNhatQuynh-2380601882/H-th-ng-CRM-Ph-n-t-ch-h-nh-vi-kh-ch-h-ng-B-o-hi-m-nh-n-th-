<?php

namespace Database\Seeders;

use App\Models\ChienDichTiepThi;
use App\Models\CoHoiBanHang;
use App\Models\KhachHangTiemNang;
use App\Models\NhanVien;
use App\Models\SanPhamBaoHiem;
use App\Models\TaiKhoan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/** Dữ liệu mẫu để thử Dashboard và luồng chốt hợp đồng. Mật khẩu mẫu: 12345678 (chỉ dùng khi phát triển). */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = NhanVien::create(['HoTen' => 'Nguyễn Quản Trị', 'Email' => 'admin@demo.vn', 'VaiTro' => 'Admin']);
        $tv = collect(['Trần An', 'Lê Bình', 'Phạm Chi'])->map(fn ($ten, $i) => NhanVien::create([
            'HoTen' => $ten, 'Email' => 'tv' . ($i + 1) . '@demo.vn', 'VaiTro' => 'TuVanVien',
        ]));

        TaiKhoan::create(['TenDangNhap' => 'admin', 'MatKhauHash' => Hash::make('12345678'), 'MaNV' => $admin->MaNV]);
        foreach ($tv as $i => $nv) {
            TaiKhoan::create(['TenDangNhap' => 'tv' . ($i + 1), 'MatKhauHash' => Hash::make('12345678'), 'MaNV' => $nv->MaNV]);
        }

        $sp = collect([
            ['An Khang Tài Lộc', 'Nhân thọ truyền thống', 20],
            ['Bảo Gia An Thịnh', 'Liên kết đầu tư', 15],
            ['Sức Khỏe Vàng', 'Sức khỏe bổ trợ', 10],
        ])->map(fn ($r) => SanPhamBaoHiem::create([
            'TenSP' => $r[0], 'LoaiSP' => $r[1], 'ThoiHan' => $r[2], 'QuyenLoiChinh' => 'Quyền lợi mẫu',
        ]));

        $cd = ChienDichTiepThi::create([
            'TenCD' => 'Facebook Ads Q4', 'KenhTiepCan' => 'Facebook Ads',
            'NgayBatDau' => now()->subMonth(), 'NgayKetThuc' => now()->addMonth(),
        ]);

        $nhuCau = ['TichLuy', 'GiaoDuc', 'HuuTri', 'YTe'];
        $mucDo = ['Nong', 'Am', 'Lanh'];

        for ($i = 1; $i <= 60; $i++) {
            $lead = KhachHangTiemNang::create([
                'HoTen' => 'Khách tiềm năng ' . $i,
                'SoDienThoai' => '09' . str_pad((string) (10000000 + $i), 8, '0', STR_PAD_LEFT),
                'Email' => "lead{$i}@example.com",
                'NguonTiepCan' => $i % 2 ? 'Chiến dịch' : 'Form web',
                'NhuCauBH' => $nhuCau[$i % 4],
                'MucDoQuanTam' => $mucDo[$i % 3],
                'TrangThai' => 'DangTuVan',
                'MaNV' => $tv[$i % 3]->MaNV,
                'MaCD' => $i % 2 ? $cd->MaCD : null,
            ]);

            // 2/3 lead có cơ hội ở các giai đoạn đầu để kéo thả và chốt thử.
            if ($i % 3 !== 0) {
                CoHoiBanHang::create([
                    'GiaiDoanTuVan' => CoHoiBanHang::GIAI_DOAN[$i % 4],
                    'PhiDuKien' => 5000000 * (1 + $i % 5),
                    'NgayDuKienHoanTat' => now()->addDays(10 + $i),
                    'MaKHTN' => $lead->MaKHTN,
                    'MaSP' => $sp[$i % 3]->MaSP,
                    'MaNV' => $lead->MaNV,
                ]);
            }
        }
    }
}
