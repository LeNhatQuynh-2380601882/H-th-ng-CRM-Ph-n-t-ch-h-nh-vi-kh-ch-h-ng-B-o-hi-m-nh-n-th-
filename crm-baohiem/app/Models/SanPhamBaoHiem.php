<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SanPhamBaoHiem extends Model
{
    protected $table = 'SAN_PHAM_BAO_HIEM';
    protected $primaryKey = 'MaSP';
    public $timestamps = false;
    protected $fillable = ['TenSP', 'LoaiSP', 'QuyenLoiChinh', 'ThoiHan', 'TrangThai'];

    public function coHoi(): HasMany
    {
        return $this->hasMany(CoHoiBanHang::class, 'MaSP', 'MaSP');
    }

    public function hopDong(): HasMany
    {
        return $this->hasMany(HopDongBaoHiem::class, 'MaSP', 'MaSP');
    }
}
