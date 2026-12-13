<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LichSuTuongTac extends Model
{
    protected $table = 'LICH_SU_TUONG_TAC';
    protected $primaryKey = 'MaLSTT';
    public $timestamps = false;
    protected $fillable = [
        'ThoiGian', 'HinhThucLienHe', 'NoiDung', 'KetQua', 'MaKHTN', 'MaKH', 'MaSP', 'MaNV',
    ];
    protected $casts = ['ThoiGian' => 'datetime'];

    public function lead(): BelongsTo
    {
        return $this->belongsTo(KhachHangTiemNang::class, 'MaKHTN', 'MaKHTN');
    }

    public function khachHang(): BelongsTo
    {
        return $this->belongsTo(KhachHang::class, 'MaKH', 'MaKH');
    }

    public function sanPham(): BelongsTo
    {
        return $this->belongsTo(SanPhamBaoHiem::class, 'MaSP', 'MaSP');
    }

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }
}
