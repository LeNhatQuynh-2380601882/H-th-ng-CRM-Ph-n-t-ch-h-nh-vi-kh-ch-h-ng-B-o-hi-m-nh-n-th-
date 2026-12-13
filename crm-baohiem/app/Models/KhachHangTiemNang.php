<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KhachHangTiemNang extends Model
{
    protected $table = 'KHACH_HANG_TIEM_NANG';
    protected $primaryKey = 'MaKHTN';
    public $timestamps = false;
    protected $fillable = [
        'HoTen', 'SoDienThoai', 'Email', 'NguonTiepCan', 'NhuCauBH',
        'MucDoQuanTam', 'TrangThai', 'MaNV', 'MaCD',
    ];

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }

    public function chienDich(): BelongsTo
    {
        return $this->belongsTo(ChienDichTiepThi::class, 'MaCD', 'MaCD');
    }

    public function coHoi(): HasMany
    {
        return $this->hasMany(CoHoiBanHang::class, 'MaKHTN', 'MaKHTN');
    }

    public function tuongTac(): HasMany
    {
        return $this->hasMany(LichSuTuongTac::class, 'MaKHTN', 'MaKHTN')->orderByDesc('ThoiGian');
    }

    public function lichHen(): HasMany
    {
        return $this->hasMany(LichHen::class, 'MaKHTN', 'MaKHTN');
    }
}
