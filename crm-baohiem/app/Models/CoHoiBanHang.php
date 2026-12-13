<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class CoHoiBanHang extends Model
{
    public const GIAI_DOAN = [
        'KhaoSatNhuCau', 'TrinhBayMinhHoa', 'NopHoSoYCBH', 'ThamDinh', 'ChotThanhCong', 'ThatBai',
    ];

    protected $table = 'CO_HOI_BAN_HANG';
    protected $primaryKey = 'MaCoHoi';
    public $timestamps = false;
    protected $fillable = [
        'GiaiDoanTuVan', 'PhiDuKien', 'NgayDuKienHoanTat', 'KetQua', 'LyDoThatBai',
        'MaKHTN', 'MaKH', 'MaSP', 'MaNV',
    ];
    protected $casts = ['NgayDuKienHoanTat' => 'date'];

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

    public function hopDong(): HasOne
    {
        return $this->hasOne(HopDongBaoHiem::class, 'MaCoHoi', 'MaCoHoi');
    }
}
