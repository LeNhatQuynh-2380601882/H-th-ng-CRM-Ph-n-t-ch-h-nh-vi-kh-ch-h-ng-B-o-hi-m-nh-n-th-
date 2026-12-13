<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KhachHang extends Model
{
    protected $table = 'KHACH_HANG';
    protected $primaryKey = 'MaKH';
    public $timestamps = false;
    protected $fillable = [
        'HoTen', 'NgaySinh', 'SoDienThoai', 'Email', 'DiaChi', 'TrangThai', 'MaNV', 'MaKHTN',
    ];

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }

    public function leadGoc(): BelongsTo
    {
        return $this->belongsTo(KhachHangTiemNang::class, 'MaKHTN', 'MaKHTN');
    }

    public function hopDong(): HasMany
    {
        return $this->hasMany(HopDongBaoHiem::class, 'MaKH', 'MaKH');
    }

    public function coHoi(): HasMany
    {
        return $this->hasMany(CoHoiBanHang::class, 'MaKH', 'MaKH');
    }

    public function tuongTac(): HasMany
    {
        return $this->hasMany(LichSuTuongTac::class, 'MaKH', 'MaKH')->orderByDesc('ThoiGian');
    }

    public function yeuCauHoTro(): HasMany
    {
        return $this->hasMany(YeuCauHoTro::class, 'MaKH', 'MaKH');
    }
}
