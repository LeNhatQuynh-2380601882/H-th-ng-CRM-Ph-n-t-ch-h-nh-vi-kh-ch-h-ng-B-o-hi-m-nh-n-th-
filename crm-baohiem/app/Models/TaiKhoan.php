<?php

namespace App\Models;

use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Bảng TAI_KHOAN làm nguồn đăng nhập (FR-01, FR-02).
 * Cấu hình trong config/auth.php: providers.users.model = App\Models\TaiKhoan::class
 */
class TaiKhoan extends Model implements AuthenticatableContract
{
    use Authenticatable;

    protected $table = 'TAI_KHOAN';
    protected $primaryKey = 'MaTK';
    public $timestamps = false;
    protected $fillable = ['TenDangNhap', 'MatKhauHash', 'TrangThaiTK', 'MaNV'];
    protected $hidden = ['MatKhauHash'];

    public function getAuthPassword(): string
    {
        return $this->MatKhauHash;
    }

    public function getAuthPasswordName(): string
    {
        return 'MatKhauHash';
    }

    public function nhanVien(): BelongsTo
    {
        return $this->belongsTo(NhanVien::class, 'MaNV', 'MaNV');
    }

    public function duocPhepDangNhap(): bool
    {
        return $this->TrangThaiTK === 'KichHoat'
            && $this->nhanVien?->TrangThai === 'HoatDong';
    }
}
