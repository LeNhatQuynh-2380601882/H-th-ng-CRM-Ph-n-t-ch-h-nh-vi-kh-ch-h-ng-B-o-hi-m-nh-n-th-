<?php

namespace App\Services;

use App\Models\CoHoiBanHang;
use App\Models\HopDongBaoHiem;
use App\Models\KhachHang;
use App\Models\LichHen;
use App\Models\LichSuTuongTac;
use App\Models\NhanVien;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Luồng 2 (SRS mục 5.2): chốt cơ hội và tự động phát hành hợp đồng.
 * Toàn bộ chạy trong một transaction; lỗi ở bước nào thì rollback toàn bộ.
 */
class CloseDealService
{
    /** @return array{khachHang: KhachHang, hopDong: HopDongBaoHiem} */
    public function chot(int $maCoHoi, NhanVien $nguoiThaoTac): array
    {
        return DB::transaction(function () use ($maCoHoi, $nguoiThaoTac) {
            // Khóa dòng để hai lần bấm đồng thời không cùng đi qua bước kiểm tra (AC-05, NFR-07).
            $coHoi = CoHoiBanHang::whereKey($maCoHoi)->lockForUpdate()->firstOrFail();

            // Bước 1: kiểm tra điều kiện
            $this->kiemTra($coHoi, $nguoiThaoTac);

            // Bước 2: cập nhật cơ hội
            $coHoi->update([
                'KetQua' => 'ThanhCong',
                'GiaiDoanTuVan' => 'ChotThanhCong',
            ]);

            // Bước 3: rẽ nhánh Lead -> Khách hàng
            $khachHang = $this->layHoacTaoKhachHang($coHoi);

            // Bước 4: tạo hợp đồng
            $hopDong = $this->taoHopDong($coHoi, $khachHang);

            // Bước 5: sinh lịch nhắc đóng phí tại KyDongPhiTiepTheo
            LichHen::create([
                'ThoiGianHen' => $hopDong->KyDongPhiTiepTheo->copy()->setTime(9, 0),
                'NoiDung' => 'Nhắc đóng phí định kỳ - HĐ #' . $hopDong->MaHD,
                'TrangThai' => 'SapToi',
                'MaKH' => $khachHang->MaKH,
                'MaNV' => $coHoi->MaNV,
            ]);

            // Bước 6: ghi nhật ký tương tác
            LichSuTuongTac::create([
                'ThoiGian' => now(),
                'HinhThucLienHe' => 'GapTrucTiep',
                'NoiDung' => 'Chốt thành công, phát hành hợp đồng #' . $hopDong->MaHD,
                'KetQua' => 'ThanhCong',
                'MaKH' => $khachHang->MaKH,
                'MaSP' => $coHoi->MaSP,
                'MaNV' => $nguoiThaoTac->MaNV,
            ]);

            // Bước 7: commit tự động khi closure kết thúc. Dashboard đọc trực tiếp từ DB nên tự cập nhật.
            return ['khachHang' => $khachHang, 'hopDong' => $hopDong];
        });
    }

    private function kiemTra(CoHoiBanHang $coHoi, NhanVien $nguoiThaoTac): void
    {
        if ($coHoi->KetQua !== 'DangXuLy') {
            throw new RuntimeException('Cơ hội không ở trạng thái đang xử lý nên không thể chốt.');
        }
        if ($coHoi->hopDong()->exists()) {
            throw new RuntimeException('Cơ hội này đã phát hành hợp đồng.');
        }
        if ($nguoiThaoTac->laTuVanVien() && $coHoi->MaNV !== $nguoiThaoTac->MaNV) {
            throw new RuntimeException('Bạn không có quyền chốt cơ hội của tư vấn viên khác.');
        }
        if (! $coHoi->MaKHTN && ! $coHoi->MaKH) {
            throw new RuntimeException('Cơ hội chưa gắn với Lead hoặc khách hàng.');
        }
    }

    private function layHoacTaoKhachHang(CoHoiBanHang $coHoi): KhachHang
    {
        // Bán thêm (upsell): đã có khách hàng, bỏ qua nhánh chuyển đổi.
        if ($coHoi->MaKH) {
            return KhachHang::findOrFail($coHoi->MaKH);
        }

        $lead = $coHoi->lead()->lockForUpdate()->firstOrFail();

        $khachHang = KhachHang::create([
            'HoTen' => $lead->HoTen,
            'SoDienThoai' => $lead->SoDienThoai,
            'Email' => $lead->Email,
            'TrangThai' => 'DangHieuLuc',
            'MaNV' => $coHoi->MaNV,
            'MaKHTN' => $lead->MaKHTN,
        ]);

        $coHoi->update(['MaKH' => $khachHang->MaKH]);
        $lead->update(['TrangThai' => 'DaChuyenDoi']);

        return $khachHang;
    }

    private function taoHopDong(CoHoiBanHang $coHoi, KhachHang $khachHang): HopDongBaoHiem
    {
        $ngayHieuLuc = Carbon::today();
        $tanSuat = 'Nam'; // [ĐỀ XUẤT] mặc định đóng theo năm, xem SRS mục 10.3

        return HopDongBaoHiem::create([
            'NgayHieuLuc' => $ngayHieuLuc,
            'ThoiHan' => $coHoi->sanPham->ThoiHan,
            'PhiDinhKy' => $coHoi->PhiDuKien,
            'TanSuatDongPhi' => $tanSuat,
            'KyDongPhiTiepTheo' => $this->kyTiepTheo($ngayHieuLuc, $tanSuat),
            'TrangThai' => 'HieuLuc', // [ĐỀ XUẤT] hoặc ChoDongPhi cho đến khi ghi nhận phí đầu
            'MaKH' => $khachHang->MaKH,
            'MaSP' => $coHoi->MaSP,
            'MaCoHoi' => $coHoi->MaCoHoi,
        ]);
    }

    private function kyTiepTheo(Carbon $tu, string $tanSuat): Carbon
    {
        return match ($tanSuat) {
            'Thang' => $tu->copy()->addMonth(),
            'Quy' => $tu->copy()->addMonths(3),
            default => $tu->copy()->addYear(),
        };
    }
}
