<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class NhanVien extends Model
{
    protected $table = 'NHAN_VIEN';
    protected $primaryKey = 'MaNV';
    public $timestamps = false;
    protected $fillable = ['HoTen', 'SoDienThoai', 'Email', 'VaiTro', 'TrangThai'];

    public function taiKhoan(): HasOne
    {
        return $this->hasOne(TaiKhoan::class, 'MaNV', 'MaNV');
    }

    public function leads(): HasMany
    {
        return $this->hasMany(KhachHangTiemNang::class, 'MaNV', 'MaNV');
    }

    public function coHoi(): HasMany
    {
        return $this->hasMany(CoHoiBanHang::class, 'MaNV', 'MaNV');
    }

    public function laTuVanVien(): bool
    {
        return $this->VaiTro === 'TuVanVien';
    }
}
