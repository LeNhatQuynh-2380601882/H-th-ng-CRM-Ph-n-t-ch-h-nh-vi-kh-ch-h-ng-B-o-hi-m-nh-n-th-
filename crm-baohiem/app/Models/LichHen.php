<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LichHen extends Model
{
    protected $table = 'LICH_HEN';
    protected $primaryKey = 'MaLichHen';
    public $timestamps = false;
    protected $fillable = ['ThoiGianHen', 'NoiDung', 'TrangThai', 'MaKHTN', 'MaKH', 'MaNV'];
    protected $casts = ['ThoiGianHen' => 'datetime'];

    public function lead(): BelongsTo
    {
        return $this->belongsTo(KhachHangTiemNang::class, 'MaKHTN', 'MaKHTN');
    }

    public function khachHang(): BelongsTo
    {
        return $this->belongsTo(KhachHang::class, 'MaKH', 'MaKH');
    }

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }
}
