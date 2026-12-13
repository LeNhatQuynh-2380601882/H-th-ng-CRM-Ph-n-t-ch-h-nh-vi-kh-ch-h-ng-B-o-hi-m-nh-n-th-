<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class YeuCauHoTro extends Model
{
    protected $table = 'YEU_CAU_HO_TRO';
    protected $primaryKey = 'MaYCHT';
    public $timestamps = false;
    protected $fillable = ['NoiDung', 'NgayTiepNhan', 'TrangThai', 'MaKH', 'MaHD', 'MaNV'];
    protected $casts = ['NgayTiepNhan' => 'datetime'];

    public function khachHang(): BelongsTo
    {
        return $this->belongsTo(KhachHang::class, 'MaKH', 'MaKH');
    }

    public function hopDong(): BelongsTo
    {
        return $this->belongsTo(HopDongBaoHiem::class, 'MaHD', 'MaHD');
    }

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }
}
