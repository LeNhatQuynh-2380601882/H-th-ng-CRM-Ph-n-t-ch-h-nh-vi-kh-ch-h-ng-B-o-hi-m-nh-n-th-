<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class HopDongBaoHiem extends Model
{
    protected $table = 'HOP_DONG_BAO_HIEM';
    protected $primaryKey = 'MaHD';
    public $timestamps = false;
    protected $fillable = [
        'NgayHieuLuc', 'ThoiHan', 'PhiDinhKy', 'TanSuatDongPhi',
        'KyDongPhiTiepTheo', 'TrangThai', 'MaKH', 'MaSP', 'MaCoHoi',
    ];
    protected $casts = ['NgayHieuLuc' => 'date', 'KyDongPhiTiepTheo' => 'date'];

    public function khachHang(): BelongsTo
    {
        return $this->belongsTo(KhachHang::class, 'MaKH', 'MaKH');
    }

    public function sanPham(): BelongsTo
    {
        return $this->belongsTo(SanPhamBaoHiem::class, 'MaSP', 'MaSP');
    }

    public function coHoi(): BelongsTo
    {
        return $this->belongsTo(CoHoiBanHang::class, 'MaCoHoi', 'MaCoHoi');
    }

    public function yeuCauHoTro(): HasMany
    {
        return $this->hasMany(YeuCauHoTro::class, 'MaHD', 'MaHD');
    }

    /** FR-29 / UI-R4: đỏ khi quá hạn hoặc còn < 7 ngày, vàng 7–30 ngày, xanh > 30 ngày. */
    public function mauCanhBao(): string
    {
        $soNgay = now()->startOfDay()->diffInDays($this->KyDongPhiTiepTheo, false);

        return match (true) {
            $soNgay < 7 => 'danger',
            $soNgay <= 30 => 'warning',
            default => 'success',
        };
    }
}
