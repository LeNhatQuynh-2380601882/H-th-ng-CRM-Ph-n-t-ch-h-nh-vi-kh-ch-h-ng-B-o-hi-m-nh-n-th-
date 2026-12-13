<?php

namespace Tests\Feature;

use App\Models\CoHoiBanHang;
use App\Models\HopDongBaoHiem;
use App\Models\KhachHang;
use App\Models\KhachHangTiemNang;
use App\Models\LichHen;
use App\Models\NhanVien;
use App\Models\SanPhamBaoHiem;
use App\Services\CloseDealService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

/** Kịch bản nghiệm thu AC-02, AC-03, AC-05, AC-07 của SRS. */
class CloseDealTest extends TestCase
{
    use RefreshDatabase;

    private function taoCoHoiTuLead(NhanVien $nv): CoHoiBanHang
    {
        $sp = SanPhamBaoHiem::create(['TenSP' => 'Test', 'LoaiSP' => 'Truyền thống', 'ThoiHan' => 10]);
        $lead = KhachHangTiemNang::create([
            'HoTen' => 'Lead A', 'SoDienThoai' => '0901234567', 'NguonTiepCan' => 'Form web',
            'NhuCauBH' => 'TichLuy', 'MaNV' => $nv->MaNV,
        ]);

        return CoHoiBanHang::create([
            'PhiDuKien' => 10000000, 'MaKHTN' => $lead->MaKHTN, 'MaSP' => $sp->MaSP, 'MaNV' => $nv->MaNV,
        ]);
    }

    public function test_ac02_chot_lead_tao_khach_hang_hop_dong_va_lich_nhac_phi(): void
    {
        $nv = NhanVien::create(['HoTen' => 'TV', 'VaiTro' => 'TuVanVien']);
        $coHoi = $this->taoCoHoiTuLead($nv);

        $kq = app(CloseDealService::class)->chot($coHoi->MaCoHoi, $nv);

        $this->assertSame('ThanhCong', $coHoi->fresh()->KetQua);
        $this->assertSame('DaChuyenDoi', $coHoi->lead->fresh()->TrangThai);
        $this->assertSame(1, KhachHang::count());
        $this->assertSame(1, HopDongBaoHiem::count());
        $this->assertSame(1, LichHen::where('MaKH', $kq['khachHang']->MaKH)->count());
    }

    public function test_ac05_chot_hai_lan_chi_tao_mot_hop_dong(): void
    {
        $nv = NhanVien::create(['HoTen' => 'TV', 'VaiTro' => 'TuVanVien']);
        $coHoi = $this->taoCoHoiTuLead($nv);
        $service = app(CloseDealService::class);

        $service->chot($coHoi->MaCoHoi, $nv);

        $this->expectException(RuntimeException::class);
        try {
            $service->chot($coHoi->MaCoHoi, $nv);
        } finally {
            $this->assertSame(1, HopDongBaoHiem::count());
        }
    }

    public function test_ac07_tu_van_vien_khong_chot_duoc_co_hoi_cua_nguoi_khac(): void
    {
        $a = NhanVien::create(['HoTen' => 'A', 'VaiTro' => 'TuVanVien']);
        $b = NhanVien::create(['HoTen' => 'B', 'VaiTro' => 'TuVanVien']);
        $coHoi = $this->taoCoHoiTuLead($a);

        $this->expectException(RuntimeException::class);
        app(CloseDealService::class)->chot($coHoi->MaCoHoi, $b);
    }
}
