<?php

namespace App\Policies;

use App\Models\TaiKhoan;
use Illuminate\Database\Eloquent\Model;

/**
 * FR-04 / NFR-03: tư vấn viên chỉ thao tác trên bản ghi có MaNV của mình.
 * Dùng chung cho Lead, KhachHang, CoHoiBanHang, LichHen, YeuCauHoTro...
 * Đăng ký: Gate::policy(KhachHangTiemNang::class, PhamViDuLieuPolicy::class); (lặp cho các Model còn lại)
 */
class PhamViDuLieuPolicy
{
    public function view(TaiKhoan $user, Model $record): bool
    {
        return $this->coQuyen($user, $record);
    }

    public function update(TaiKhoan $user, Model $record): bool
    {
        return $this->coQuyen($user, $record);
    }

    public function delete(TaiKhoan $user, Model $record): bool
    {
        // Xóa cứng bị hạn chế (DR-01); chỉ Admin/Quản lý.
        return ! $user->nhanVien->laTuVanVien();
    }

    private function coQuyen(TaiKhoan $user, Model $record): bool
    {
        $nv = $user->nhanVien;

        return ! $nv->laTuVanVien() || (int) $record->MaNV === (int) $nv->MaNV;
    }
}
